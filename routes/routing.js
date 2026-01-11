const express = require('express')
const userController = require('../controllers/userController')
const storeController = require('../controllers/storeController')
const upload = require('../middlewares/multerMiddleware')
const { adminMiddleware } = require('../middlewares/jwtMiddleware')
const jwtMiddleware = require("../middlewares/jwtMiddleware");
const orderController = require('../controllers/orderController');
const router = new express.Router()

// user
// register
router.post('/register', userController.registerController)
// login
router.post('/login', userController.loginController)
// google login
router.post('/google/sign-in', userController.googleLoginController)

// PUBLIC ROUTES - No authentication required
// Get all approved stores (public view)
router.get('/stores', storeController.getPublicStores)
// Get single store details (public view)
router.get('/store/:storeId', storeController.getPublicStoreById)

// store
// store register (with file uploads)
router.post('/store/register',upload.fields([{ name: 'licenseFile', maxCount: 1 },{ name: 'storeImage', maxCount: 1 }]),storeController.registerStore)

// store login
router.post('/store/login', storeController.loginStore)

// ADMIN PROTECTED ROUTES
// Admin Dashboard Stats
router.get('/admin/stats', jwtMiddleware, storeController.getDashboardStats);

// Get Pending Stores
router.get('/admin/pending-stores', jwtMiddleware, storeController.getPendingStores);

// Get Approved Stores
router.get('/admin/approved-stores', jwtMiddleware, storeController.getApprovedStores);

// Get All Stores (admin view with filters)
router.get('/admin/stores', jwtMiddleware, storeController.getAllStoresAdmin);

// Get Store by ID (admin view)
router.get('/admin/store/:storeId', jwtMiddleware, storeController.getStoreByIdAdmin);

// Approve Store
router.put('/admin/approve-store/:storeId', jwtMiddleware, storeController.approveStore);

// Reject Store
router.put('/admin/reject-store/:storeId', jwtMiddleware, storeController.rejectStore);

// Delete Store
router.delete('/admin/store/:storeId', jwtMiddleware, storeController.deleteStore);

// Get Recent Activity
router.get('/admin/recent-activity', jwtMiddleware, storeController.getRecentActivity);

// STORE OWNER PROTECTED ROUTES
// Store owner get profile
router.get('/store/profile', jwtMiddleware, storeController.getStoreProfile);

// Store owner edit profile
router.put('/store/profile', jwtMiddleware, upload.single('storeImage'), storeController.updateStoreProfile);

// Public route - create order
router.post('/orders/create', orderController.createOrder);

// Protected routes - require store owner authentication
router.get('/orders/store', jwtMiddleware, orderController.getStoreOrders);

// order status
router.patch('/orders/:orderId/status', jwtMiddleware, orderController.updateOrderStatus);

// get order
router.get('/orders/:orderId', jwtMiddleware, orderController.getOrderById);

module.exports = router