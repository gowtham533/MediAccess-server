const Store = require('../models/storeModel');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');


// Register Store Owner
exports.registerStore = async (req, res) => {
  try {
    const {
      username,
      email,
      password,
      phone,
      storeName,
      city,
      area,
      pincode,
      storeAddress,
      licenseNumber
    } = req.body;

    console.log("Registration request:", req.body);
    console.log("Files:", req.files);

    if (!username || !email || !password || !phone || !storeName || 
        !city || !area || !pincode || !storeAddress || !licenseNumber) {
      return res.status(400).json('All fields are required');
    }

    if (!req.files || !req.files.licenseFile || !req.files.storeImage) {
      return res.status(400).json('License file and store image are required');
    }

    const existingEmail = await Store.findOne({ email });
    if (existingEmail) {
      return res.status(409).json('Email already registered');
    }

    const existingLicense = await Store.findOne({ licenseNumber });
    if (existingLicense) {
      return res.status(409).json('License number already registered');
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const newStore = new Store({
      username,
      email,
      password: hashedPassword,
      phone,
      storeName,
      city,
      area,
      pincode,
      storeAddress,
      licenseNumber,
      licenseFile: req.files.licenseFile[0].path,
      storeImage: req.files.storeImage[0].path
    });

    await newStore.save();
    res.status(200).json('Store registered successfully. Awaiting admin approval.');

  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json('Server error during registration');
  }
};

// Login Store Owner
exports.loginStore = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json('Email and password are required');
    }

    const store = await Store.findOne({ email });
    if (!store) {
      return res.status(404).json('Store not found. Please register first.');
    }

    if (!store.isApproved) {
      return res.status(401).json('Your account is pending admin approval');
    }

    if (store.status === 'rejected') {
      return res.status(401).json('Your account has been rejected');
    }

    const isPasswordValid = await bcrypt.compare(password, store.password);
    if (!isPasswordValid) {
      return res.status(401).json('Invalid email or password');
    }

    const token = jwt.sign(
      { 
        userId: store._id, 
        email: store.email, 
        role: store.role,
        userMail: store.email
      },
      process.env.JWTSECRET,
      { expiresIn: '7d' }
    );

    res.status(200).json({
      token,
      user: {
        id: store._id,
        username: store.username,
        email: store.email,
        role: store.role,
        storeName: store.storeName,
        storeImage: store.storeImage,
        phone: store.phone,
        city: store.city,
        area: store.area,
        pincode: store.pincode,
        storeAddress: store.storeAddress,
        licenseNumber: store.licenseNumber,    
        licenseFile: store.licenseFile,         
        status: store.status,                   
        isApproved: store.isApproved            
      }
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json('Server error during login');
  }
};

exports.getDashboardStats = async (req, res) => {
  try {
    // Count approved stores
    const totalStores = await Store.countDocuments({ status: 'approved' });
    
    // Count pending store requests
    const pendingApprovals = await Store.countDocuments({ status: 'pending' });
    
    // Count rejected stores
    const rejectedStores = await Store.countDocuments({ status: 'rejected' });
    
    // Count regular users (NOT store owners)
    // You need to import your User model at the top of the file:
    // const User = require('../models/userModel');
    const User = require('../models/userModel'); // Add this import at the top
    const activeUsers = await User.countDocuments();
    
    // Calculate total searches (implement based on your search logging)
    const totalSearches = '0'; // Update this based on your implementation

    res.status(200).json({
      totalStores,        // Approved stores count
      activeUsers,        // Regular users count
      pendingApprovals,   // Pending store requests
      totalSearches,      // Total searches
      rejectedStores      // Rejected stores
    });
  } catch (error) {
    console.error('Dashboard stats error:', error);
    res.status(500).json({ message: 'Error fetching dashboard statistics' });
  }
};

// Get All Pending Stores
exports.getPendingStores = async (req, res) => {
  try {
    const pendingStores = await Store.find({ status: 'pending' })
      .select('-password')
      .sort({ createdAt: -1 });

    const formattedStores = pendingStores.map(store => ({
      _id: store._id,
      id: store._id,
      name: store.storeName,
      owner: store.username,
      location: `${store.city}, ${store.area}`,
      license: store.licenseNumber,
      status: store.status,
      submittedDate: store.createdAt.toISOString().split('T')[0],
      phone: store.phone,
      email: store.email,
      storeAddress: store.storeAddress,
      pincode: store.pincode,
      licenseFile: store.licenseFile,
      storeImage: store.storeImage,
      createdAt: store.createdAt
    }));

    res.status(200).json({ stores: formattedStores });
  } catch (error) {
    console.error('Get pending stores error:', error);
    res.status(500).json({ message: 'Error fetching pending stores' });
  }
};

// Get All Approved Stores
exports.getApprovedStores = async (req, res) => {
  try {
    const approvedStores = await Store.find({ status: 'approved' })
      .select('-password')
      .sort({ approvedAt: -1 });

    res.status(200).json({ stores: approvedStores });
  } catch (error) {
    console.error('Get approved stores error:', error);
    res.status(500).json({ message: 'Error fetching approved stores' });
  }
};

// Get All Stores (with filters)
exports.getAllStores = async (req, res) => {
  try {
    const stores = await Store.find({ role: "storeOwner" })

    res.status(200).json({
      success: true,
      count: stores.length,
      stores
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch stores"
    });
  }
};

// Approve Store
exports.approveStore = async (req, res) => {
  try {
    const { storeId } = req.params;
    
    const store = await Store.findById(storeId);
    
    if (!store) {
      return res.status(404).json({ message: 'Store not found' });
    }

    if (store.status === 'approved') {
      return res.status(400).json({ message: 'Store is already approved' });
    }

    store.status = 'approved';
    store.isApproved = true;
    store.approvedBy = req.user.userId; // ✅ FIXED: Changed from req.payload
    store.approvedAt = new Date();

    await store.save();

    res.status(200).json({ 
      message: 'Store approved successfully',
      store: {
        _id: store._id,
        storeName: store.storeName,
        status: store.status
      }
    });
  } catch (error) {
    console.error('Approve store error:', error);
    res.status(500).json({ message: 'Error approving store' });
  }
};

// Reject Store
exports.rejectStore = async (req, res) => {
  try {
    const { storeId } = req.params;
    const { reason } = req.body;

    const store = await Store.findById(storeId);
    
    if (!store) {
      return res.status(404).json({ message: 'Store not found' });
    }

    store.status = 'rejected';
    store.isApproved = false;
    store.rejectionReason = reason || 'Not specified';
    store.rejectedBy = req.user.userId; // ✅ FIXED: Changed from req.payload
    store.rejectedAt = new Date();

    await store.save();

    res.status(200).json({ 
      message: 'Store rejected',
      store: {
        _id: store._id,
        storeName: store.storeName,
        status: store.status
      }
    });
  } catch (error) {
    console.error('Reject store error:', error);
    res.status(500).json({ message: 'Error rejecting store' });
  }
};

// Get Recent Activity
exports.getRecentActivity = async (req, res) => {
  try {
    // Get recently registered stores
    const recentRegistrations = await Store.find()
      .sort({ createdAt: -1 })
      .limit(3)
      .select('storeName createdAt status');

    // Get recently approved stores
    const recentApprovals = await Store.find({ status: 'approved' })
      .sort({ approvedAt: -1 })
      .limit(2)
      .select('storeName approvedAt');

    const activities = [];

    // Add registrations
    recentRegistrations.forEach(store => {
      activities.push({
        action: 'New store registered',
        store: store.storeName,
        time: getTimeAgo(store.createdAt),
        type: 'registration',
        status: store.status
      });
    });

    // Add approvals
    recentApprovals.forEach(store => {
      if (store.approvedAt) {
        activities.push({
          action: 'Store approved',
          store: store.storeName,
          time: getTimeAgo(store.approvedAt),
          type: 'approval'
        });
      }
    });

    // Sort by most recent
    activities.sort((a, b) => {
      const timeA = parseTimeAgo(a.time);
      const timeB = parseTimeAgo(b.time);
      return timeA - timeB;
    });

    res.status(200).json({ activities: activities.slice(0, 5) });
  } catch (error) {
    console.error('Get recent activity error:', error);
    res.status(500).json({ message: 'Error fetching recent activity' });
  }
};

// Get Store Details by ID
exports.getStoreById = async (req, res) => {
  try {
    const { storeId } = req.params;
    
    const store = await Store.findById(storeId).select('-password');
    
    if (!store) {
      return res.status(404).json({ message: 'Store not found' });
    }

    res.status(200).json({ store });
  } catch (error) {
    console.error('Get store details error:', error);
    res.status(500).json({ message: 'Error fetching store details' });
  }
};

// Delete Store (Admin only)
exports.deleteStore = async (req, res) => {
  try {
    const { storeId } = req.params;
    
    const store = await Store.findByIdAndDelete(storeId);
    
    if (!store) {
      return res.status(404).json({ message: 'Store not found' });
    }

    res.status(200).json({ message: 'Store deleted successfully' });
  } catch (error) {
    console.error('Delete store error:', error);
    res.status(500).json({ message: 'Error deleting store' });
  }
};

// Get Store Owner Profile
exports.getStoreProfile = async (req, res) => {
  try {
    console.log("JWT USER:", req.user);

    const storeId = req.user?.userId;

    if (!storeId) {
      return res.status(400).json({
        success: false,
        message: "Invalid token payload",
        data: null
      });
    }

    const store = await Store.findById(storeId).select("-password");

    if (!store) {
      return res.status(404).json({
        success: false,
        message: "Store not found",
        data: null
      });
    }

    const storeData = {
      _id: store._id,
      username: store.username,
      email: store.email,
      role: store.role,
      storeName: store.storeName,
      storeImage: store.storeImage,
      phone: store.phone,
      city: store.city,
      area: store.area,
      pincode: store.pincode,
      storeAddress: store.storeAddress,
      licenseNumber: store.licenseNumber,
      licenseFile: store.licenseFile,
      status: store.status,                    
      isApproved: store.isApproved,            
      createdAt: store.createdAt,
      updatedAt: store.updatedAt
    };

    res.status(200).json({
      success: true,
      message: "Store profile fetched",
      data: storeData  
    });

  } catch (error) {
    console.error("STORE PROFILE ERROR:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching store details",
      data: null
    });
  }
};

// Update Store Owner Profile
exports.updateStoreProfile = async (req, res) => {
  try {
    console.log('Update request body:', req.body);
    console.log('Update request file:', req.file);
    console.log('JWT payload:', req.user);

    const storeId = req.user.userId;
    const { storeName, phone, city, area, pincode, storeAddress } = req.body;

    if (!storeId) {
      return res.status(400).json({ message: 'User ID not found in token' });
    }

    const store = await Store.findById(storeId);
    
    if (!store) {
      return res.status(404).json({ message: 'Store not found' });
    }

    // Update fields
    if (storeName) store.storeName = storeName;
    if (phone) store.phone = phone;
    if (city) store.city = city;
    if (area) store.area = area;
    if (pincode) store.pincode = pincode;
    if (storeAddress) store.storeAddress = storeAddress;

    // Update store image if provided
    if (req.file) {
      store.storeImage = req.file.path;
      console.log('New image path:', req.file.path);
    }

    store.updatedAt = new Date();
    await store.save();

    console.log('Store updated successfully:', store);

    // Return complete store object
    res.status(200).json({ 
      message: 'Store profile updated successfully',
      updatedStore: {
        _id: store._id,
        storeName: store.storeName,
        username: store.username,
        email: store.email,
        phone: store.phone,
        city: store.city,
        area: store.area,
        pincode: store.pincode,
        storeAddress: store.storeAddress,
        storeImage: store.storeImage,
        licenseNumber: store.licenseNumber,
        licenseFile: store.licenseFile,
        status: store.status,
        role: store.role,
        isApproved: store.isApproved
      }
    });
  } catch (error) {
    console.error('Update store profile error:', error);
    res.status(500).json({ 
      message: 'Error updating store profile',
      error: error.message 
    });
  }
};

// PUBLIC: Get All Approved Stores (for users browsing)
exports.getPublicStores = async (req, res) => {
  try {
    const stores = await Store.find({ 
      role: "storeOwner",
      status: "approved",
      isApproved: true
    })
    .select('-password -licenseFile -licenseNumber')
    .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: stores.length,
      stores
    });
  } catch (error) {
    console.error('Get public stores error:', error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch stores"
    });
  }
};

// PUBLIC: Get Store Details by ID (for users viewing store)
exports.getPublicStoreById = async (req, res) => {
  try {
    const { storeId } = req.params;
    
    const store = await Store.findOne({
      _id: storeId,
      status: "approved",
      isApproved: true
    }).select('-password -licenseFile -licenseNumber');
    
    if (!store) {
      return res.status(404).json({ 
        success: false,
        message: 'Store not found or not approved' 
      });
    }

    res.status(200).json({ 
      success: true,
      store 
    });
  } catch (error) {
    console.error('Get public store details error:', error);
    res.status(500).json({ 
      success: false,
      message: 'Error fetching store details' 
    });
  }
};

// ADMIN: Get All Stores (rename existing getAllStores)
exports.getAllStoresAdmin = async (req, res) => {
  try {
    const stores = await Store.find({ role: "storeOwner" })
      .select('-password')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: stores.length,
      stores
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch stores"
    });
  }
};

// ADMIN: Get Store by ID (rename existing getStoreById)
exports.getStoreByIdAdmin = async (req, res) => {
  try {
    const { storeId } = req.params;
    
    const store = await Store.findById(storeId).select('-password');
    
    if (!store) {
      return res.status(404).json({ message: 'Store not found' });
    }

    res.status(200).json({ store });
  } catch (error) {
    console.error('Get store details error:', error);
    res.status(500).json({ message: 'Error fetching store details' });
  }
};