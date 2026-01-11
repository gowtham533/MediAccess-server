const Order = require('../models/orderModel');
const Store = require('../models/storeModel');
const mongoose = require('mongoose');

// Create new order
exports.createOrder = async (req, res) => {
  try {
    const { storeId, storeName, customerName, customerPhone, deliveryAddress, medicines, totalAmount, paymentMethod } = req.body;

    console.log('=== Create Order Request ===');
    console.log('Request body:', JSON.stringify(req.body, null, 2));

    // Validate required fields
    if (!storeId || !storeName || !customerName || !customerPhone || !deliveryAddress || !medicines || !totalAmount) {
      console.log('Missing fields:', {
        storeId: !!storeId,
        storeName: !!storeName,
        customerName: !!customerName,
        customerPhone: !!customerPhone,
        deliveryAddress: !!deliveryAddress,
        medicines: !!medicines,
        totalAmount: !!totalAmount
      });
      return res.status(400).json({ 
        success: false,
        message: 'All fields are required' 
      });
    }

    // Validate medicines array
    if (!Array.isArray(medicines) || medicines.length === 0) {
      return res.status(400).json({ 
        success: false,
        message: 'Medicines array is required and must not be empty' 
      });
    }

    // Validate storeId format
    if (!mongoose.Types.ObjectId.isValid(storeId)) {
      console.log('Invalid storeId format:', storeId);
      return res.status(400).json({ 
        success: false,
        message: 'Invalid store ID format' 
      });
    }

    const store = await Store.findById(storeId);
    if (!store) {
      console.log('Store not found for ID:', storeId);
      return res.status(404).json({ 
        success: false,
        message: 'Store not found' 
      });
    }

    if (store.status !== 'approved') {
      return res.status(400).json({ 
        success: false,
        message: 'Store is not approved for orders' 
      });
    }

    // Generate order number manually
    const orderCount = await Order.countDocuments();
    const orderNumber = `ORD${String(orderCount + 1).padStart(6, '0')}`;

    const newOrder = new Order({
      storeId,
      storeName,
      customerName,
      customerPhone,
      deliveryAddress,
      medicines,
      totalAmount,
      paymentMethod: paymentMethod || 'Cash on Delivery',
      orderNumber
    });

    console.log('Saving order:', JSON.stringify(newOrder, null, 2));
    await newOrder.save();
    console.log('Order saved successfully');

    res.status(201).json({
      success: true,
      message: 'Order placed successfully',
      order: newOrder
    });

  } catch (error) {
    console.error('Create order error:', error);
    console.error('Error name:', error.name);
    console.error('Error message:', error.message);
    console.error('Error stack:', error.stack);
    
    res.status(500).json({ 
      success: false,
      message: 'Error creating order', 
      error: error.message,
      details: error.toString()
    });
  }
};

// Get all orders for a specific store (for store owner)
exports.getStoreOrders = async (req, res) => {
  try {
    const storeId = req.user.userId; // Get from JWT token

    const orders = await Order.find({ storeId })
      .sort({ createdAt: -1 });

    const stats = {
      totalOrders: orders.length,
      pendingOrders: orders.filter(o => o.status === 'pending').length,
      confirmedOrders: orders.filter(o => o.status === 'confirmed').length,
      deliveredOrders: orders.filter(o => o.status === 'delivered').length,
      totalRevenue: orders
        .filter(o => o.status === 'delivered')
        .reduce((sum, o) => sum + o.totalAmount, 0)
    };

    res.status(200).json({
      success: true,
      stats,
      orders
    });

  } catch (error) {
    console.error('Get store orders error:', error);
    res.status(500).json({ message: 'Error fetching orders' });
  }
};

// Update order status
exports.updateOrderStatus = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { status } = req.body;
    const storeId = req.user.userId;

    const order = await Order.findOne({ _id: orderId, storeId });

    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const validStatuses = ['pending', 'confirmed', 'preparing', 'out-for-delivery', 'delivered', 'cancelled'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }

    order.status = status;
    await order.save();

    res.status(200).json({
      success: true,
      message: 'Order status updated',
      order
    });

  } catch (error) {
    console.error('Update order status error:', error);
    res.status(500).json({ message: 'Error updating order status' });
  }
};

// Get single order details
exports.getOrderById = async (req, res) => {
  try {
    const { orderId } = req.params;
    const storeId = req.user.userId;

    const order = await Order.findOne({ _id: orderId, storeId });

    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    res.status(200).json({
      success: true,
      order
    });

  } catch (error) {
    console.error('Get order details error:', error);
    res.status(500).json({ message: 'Error fetching order details' });
  }
};