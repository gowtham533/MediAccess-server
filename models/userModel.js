const mongoose = require('mongoose')

const userSchema = new mongoose.Schema({

    username: {
        type: String,
        required: true
    },
    email: {
        type: String,
        required: true
    },
    password: {
        type: String,
        required: true
    },
    role: {
        type: String,
        enum: ["admin", "storeowner", "user"],
        default: "user"
    },
    isApproved: {
        type: Boolean,
        default: false
    }


})


const users = mongoose.model("users", userSchema)


module.exports = users