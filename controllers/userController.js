const users = require('../models/userModel')
// jsonwebtoken
const jwt = require("jsonwebtoken")

// register
exports.registerController = async (req, res) => {
    console.log("Inside registerController")

    const { username, password, email, role } = req.body
    console.log(username, password, email, role)

    try {
        // check mail in model
        const existingUser = await users.findOne({ email })

        if (existingUser) {
            return res.status(409).json("User already exist..please login")
        } else {
            const newUser = new users({
                username,
                email,
                password,
                role: role || "user",
                isApproved: role === "storeowner" ? false : true
            })

            await newUser.save()
            res.status(200).json(newUser)
        }
    } catch (error) {
        console.log(error)
        res.status(500).json(error)
    }
}

// login
exports.loginController = async (req, res) => {
    console.log("Inside loginController")

    const { email, password, loginAs } = req.body
    console.log(email, password, loginAs)

    try {
        // check mail in model
        const existingUser = await users.findOne({ email })

        if (!existingUser) {
            return res.status(404).json("Account does not Exist!!!")
        }

        // role-based portal check 
        if (loginAs && existingUser.role !== loginAs) {
            return res.status(403).json("Invalid login portal")
        }

        // storeowner approval check
        if (
            existingUser.role === "storeowner" &&
            !existingUser.isApproved
        ) {
            return res
                .status(403)
                .json("Store owner account waiting for admin approval")
        }

        // Admin check - admins are always approved
        if (existingUser.role === "admin") {
            console.log("Admin login detected");
        }

        if (password === existingUser.password) {
            // generate token
            const token = jwt.sign(
                {
                    userId: existingUser._id,
                    userMail: existingUser.email,
                    role: existingUser.role
                },
                process.env.JWTSECRET
            )

            res.status(200).json({ user: existingUser, token })
        } else {
            res.status(401).json("Incorrect email/password")
        }

    } catch (error) {
        console.log(error)
        res.status(500).json(error)
    }
}

// google login
exports.googleLoginController = async (req, res) => {
    console.log("Inside googleLoginController")

    const { email, username, picture, role } = req.body
    console.log(email, username, picture, role)

    try {
        let existingUser = await users.findOne({ email })

        if (!existingUser) {
            existingUser = await users.create({
                username,
                email,
                password: email, 
                picture,
                role: role || "user",
                isApproved: role === "storeowner" ? false : true
            })
        }
        //  storeowner approval check
        if (
            existingUser.role === "storeowner" &&
            !existingUser.isApproved
        ) {
            return res
                .status(403)
                .json("Store owner account waiting for admin approval")
        }
        const token = jwt.sign(
            {
                userMail: existingUser.email,
                role: existingUser.role
            },
            process.env.JWTSECRET
        )

        res.status(200).json({ user: existingUser, token })

    } catch (error) {
        console.log(error)
        res.status(500).json(error)
    }
}
