const pool = require('../config/database');

class AuditLog {
    constructor(data = {}) {
        this.id = data.id || null;
        this.user_id = data.user_id || null;
        this.action = data.action || '';
        this.resource = data.resource || '';
        this.resource_id = data.resource_id || null;
        this.details = data.details || null;
        this.ip_address = data.ip_address || null;
        this.user_agent = data.user_agent || null;
        this.created_at = data.created_at || null;
    }

    // Find by ID
    static async findById(id) {
        try {
            const [rows] = await pool.query(
                `SELECT al.*, u.username 
                 FROM audit_log al
                 LEFT JOIN users u ON al.user_id = u.id
                 WHERE al.id = ?`,
                [id]
            );
            return rows.length > 0 ? new AuditLog(rows[0]) : null;
        } catch (error) {
            console.error('Error finding audit log:', error);
            throw error;
        }
    }

    // Get all with pagination
    static async findAll(options = {}) {
        try {
            const { page = 1, limit = 20, action = '', resource = '', user_id = '' } = options;
            const offset = (page - 1) * limit;
            
            let query = `
                SELECT al.*, u.username 
                FROM audit_log al
                LEFT JOIN users u ON al.user_id = u.id
                WHERE 1=1
            `;
            const params = [];

            if (action) {
                query += ' AND al.action = ?';
                params.push(action);
            }

            if (resource) {
                query += ' AND al.resource = ?';
                params.push(resource);
            }

            if (user_id) {
                query += ' AND al.user_id = ?';
                params.push(user_id);
            }

            const countQuery = query.replace(
                /SELECT .* FROM/,
                'SELECT COUNT(*) as total FROM'
            );
            const [countRows] = await pool.query(countQuery, params);
            const total = countRows[0].total;

            query += ' ORDER BY al.created_at DESC LIMIT ? OFFSET ?';
            params.push(parseInt(limit), parseInt(offset));

            const [rows] = await pool.query(query, params);
            
            return {
                data: rows.map(row => new AuditLog(row)),
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    totalPages: Math.ceil(total / limit)
                }
            };
        } catch (error) {
            console.error('Error finding all audit logs:', error);
            throw error;
        }
    }

    // Get logs by user
    static async findByUserId(userId, limit = 50) {
        try {
            const [rows] = await pool.query(
                `SELECT al.*, u.username 
                 FROM audit_log al
                 LEFT JOIN users u ON al.user_id = u.id
                 WHERE al.user_id = ?
                 ORDER BY al.created_at DESC
                 LIMIT ?`,
                [userId, limit]
            );
            return rows.map(row => new AuditLog(row));
        } catch (error) {
            console.error('Error finding audit logs by user:', error);
            throw error;
        }
    }

    // Get logs by resource
    static async findByResource(resource, resourceId = null, limit = 50) {
        try {
            let query = `
                SELECT al.*, u.username 
                FROM audit_log al
                LEFT JOIN users u ON al.user_id = u.id
                WHERE al.resource = ?
            `;
            const params = [resource];

            if (resourceId) {
                query += ' AND al.resource_id = ?';
                params.push(resourceId);
            }

            query += ' ORDER BY al.created_at DESC LIMIT ?';
            params.push(limit);

            const [rows] = await pool.query(query, params);
            return rows.map(row => new AuditLog(row));
        } catch (error) {
            console.error('Error finding audit logs by resource:', error);
            throw error;
        }
    }

    // Create
    static async create(data) {
        try {
            const { user_id, action, resource, resource_id, details, ip_address, user_agent } = data;
            
            const [result] = await pool.query(
                `INSERT INTO audit_log 
                 (user_id, action, resource, resource_id, details, ip_address, user_agent)
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [
                    user_id || null, 
                    action, 
                    resource, 
                    resource_id || null,
                    details ? JSON.stringify(details) : null,
                    ip_address || null,
                    user_agent || null
                ]
            );
            
            return await AuditLog.findById(result.insertId);
        } catch (error) {
            console.error('Error creating audit log:', error);
            throw error;
        }
    }

    // Log action helper
    static async logAction(userId, action, resource, resourceId = null, details = null, req = null) {
        try {
            const ip_address = req ? req.ip || req.connection.remoteAddress : null;
            const user_agent = req ? req.headers['user-agent'] : null;
            
            return await AuditLog.create({
                user_id: userId,
                action,
                resource,
                resource_id: resourceId,
                details,
                ip_address,
                user_agent
            });
        } catch (error) {
            console.error('Error logging action:', error);
            // Don't throw - logging should not break the main flow
            return null;
        }
    }

    // Get statistics
    static async getStats(days = 30) {
        try {
            const [rows] = await pool.query(
                `SELECT 
                    action,
                    resource,
                    COUNT(*) as count,
                    DATE(created_at) as date
                 FROM audit_log
                 WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
                 GROUP BY action, resource, DATE(created_at)
                 ORDER BY date DESC, count DESC`,
                [days]
            );
            return rows;
        } catch (error) {
            console.error('Error getting audit stats:', error);
            throw error;
        }
    }

    // Get recent actions
    static async getRecent(limit = 10) {
        try {
            const [rows] = await pool.query(
                `SELECT al.*, u.username 
                 FROM audit_log al
                 LEFT JOIN users u ON al.user_id = u.id
                 ORDER BY al.created_at DESC
                 LIMIT ?`,
                [limit]
            );
            return rows.map(row => new AuditLog(row));
        } catch (error) {
            console.error('Error getting recent actions:', error);
            throw error;
        }
    }

    // Delete old logs
    static async deleteOld(days = 90) {
        try {
            const [result] = await pool.query(
                'DELETE FROM audit_log WHERE created_at < DATE_SUB(NOW(), INTERVAL ? DAY)',
                [days]
            );
            return result.affectedRows;
        } catch (error) {
            console.error('Error deleting old logs:', error);
            throw error;
        }
    }

    // To JSON
    toJSON() {
        return {
            id: this.id,
            user_id: this.user_id,
            action: this.action,
            resource: this.resource,
            resource_id: this.resource_id,
            details: this.details ? JSON.parse(this.details) : null,
            ip_address: this.ip_address,
            user_agent: this.user_agent,
            created_at: this.created_at
        };
    }
}

module.exports = AuditLog;