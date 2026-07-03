const pool = require('../config/database');

const checkRole = (...allowedRoles) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: 'Unauthorized'
            });
        }
        
        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: 'Access denied. Insufficient permissions.',
                required_roles: allowedRoles,
                user_role: req.user.role
            });
        }
        
        next();
    };
};

const checkPermission = (resource, action) => {
    return async (req, res, next) => {
        try {
            if (!req.user) {
                return res.status(401).json({
                    success: false,
                    message: 'Unauthorized'
                });
            }
            
            // Admin has all permissions
            if (req.user.role === 'admin') {
                return next();
            }
            
            const [rows] = await pool.query(
                `SELECT COUNT(*) as count 
                 FROM users u
                 JOIN role_permissions rp ON u.role_id = rp.role_id
                 JOIN permissions p ON rp.permission_id = p.id
                 WHERE u.id = ? AND p.resource = ? AND p.action = ?`,
                [req.user.userId, resource, action]
            );
            
            if (rows[0].count === 0) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied. Insufficient permissions.',
                    required: { resource, action }
                });
            }
            
            next();
        } catch (error) {
            console.error('Permission check error:', error);
            res.status(500).json({
                success: false,
                message: 'Error checking permissions'
            });
        }
    };
};

module.exports = {
    checkRole,
    checkPermission
};