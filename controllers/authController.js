const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/database');
const { sendEmail } = require('../services/emailService');

// Register new user
exports.register = async (req, res) => {
  const { email, password, firstName, lastName, phone } = req.body;

  try {
    // Check if user already exists
    const userExists = await pool.query(
      'SELECT * FROM users_epoxy WHERE email = $1',
      [email]
    );

    if (userExists.rows.length > 0) {
      return res.status(400).json({ error: 'User already exists' });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    // Create new user
    const newUser = await pool.query(
      `INSERT INTO users_epoxy (email, password_hash, first_name, last_name, phone, loyalty_points)
       VALUES ($1, $2, $3, $4, $5, 0) RETURNING user_id, email, first_name, last_name, role, loyalty_points`,
      [email, passwordHash, firstName, lastName, phone]
    );

    // Award welcome points
    await pool.query(
      `INSERT INTO loyalty_points_epoxy (user_id, points_earned, reason) VALUES ($1, $2, $3)`,
      [newUser.rows[0].user_id, 50, 'Dobrodošli bonus']
    );

    await pool.query(
      `UPDATE users_epoxy SET loyalty_points = loyalty_points + 50 WHERE user_id = $1`,
      [newUser.rows[0].user_id]
    );

    // Send welcome email
    sendEmail(email, 'welcome', {
      first_name: firstName,
      last_name: lastName
    }).catch(err => console.error('Email error:', err));

    // Generate JWT token
    const token = jwt.sign(
      {
        userId: newUser.rows[0].user_id,
        email: newUser.rows[0].email,
        role: newUser.rows[0].role
      },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.status(201).json({
      message: 'User registered successfully',
      token,
      user: newUser.rows[0]
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

// Login user
exports.login = async (req, res) => {
  const { email, password } = req.body;

  try {
    // Check if user exists
    const user = await pool.query(
      'SELECT * FROM users_epoxy WHERE email = $1',
      [email]
    );

    if (user.rows.length === 0) {
      return res.status(400).json({ error: 'Invalid credentials' });
    }

    // Verify password
    const isMatch = await bcrypt.compare(password, user.rows[0].password_hash);

    if (!isMatch) {
      return res.status(400).json({ error: 'Invalid credentials' });
    }

    // Generate JWT token
    const token = jwt.sign(
      {
        userId: user.rows[0].user_id,
        email: user.rows[0].email,
        role: user.rows[0].role
      },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    // Remove password from response
    const { password_hash, ...userWithoutPassword } = user.rows[0];

    res.json({
      message: 'Login successful',
      token,
      user: userWithoutPassword
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

// Get current user profile
exports.getProfile = async (req, res) => {
  try {
    const user = await pool.query(
      'SELECT user_id, email, first_name, last_name, phone, role, loyalty_points, created_at FROM users_epoxy WHERE user_id = $1',
      [req.user.userId]
    );

    if (user.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json(user.rows[0]);
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

// Update user profile
exports.updateProfile = async (req, res) => {
  const { firstName, lastName, phone } = req.body;

  try {
    const updatedUser = await pool.query(
      `UPDATE users_epoxy 
       SET first_name = $1, last_name = $2, phone = $3, updated_at = CURRENT_TIMESTAMP
       WHERE user_id = $4
       RETURNING user_id, email, first_name, last_name, phone, role, loyalty_points`,
      [firstName, lastName, phone, req.user.userId]
    );

    res.json(updatedUser.rows[0]);
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

// Generate 6-digit verification code
function generateVerificationCode() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

// Send verification email
exports.sendVerificationCode = async (req, res) => {
  const { email } = req.body;

  try {
    const user = await pool.query('SELECT * FROM users_epoxy WHERE email = $1', [email]);
    
    if (user.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (user.rows[0].email_verified) {
      return res.status(400).json({ error: 'Email already verified' });
    }

    const code = generateVerificationCode();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

    await pool.query(
      'INSERT INTO email_verifications_epoxy (user_id, verification_code, expires_at) VALUES ($1, $2, $3)',
      [user.rows[0].user_id, code, expiresAt]
    );

    // Send verification email
    sendEmail(email, 'verification', {
      first_name: user.rows[0].first_name,
      code
    }).catch(err => console.error('Email error:', err));

    res.json({ message: 'Verification code sent' });
  } catch (error) {
    console.error('Send verification error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

// Verify email
exports.verifyEmail = async (req, res) => {
  const { email, code } = req.body;

  try {
    const user = await pool.query('SELECT * FROM users_epoxy WHERE email = $1', [email]);
    
    if (user.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const verification = await pool.query(
      `SELECT * FROM email_verifications_epoxy 
       WHERE user_id = $1 AND verification_code = $2 AND verified = FALSE AND expires_at > NOW() 
       ORDER BY created_at DESC LIMIT 1`,
      [user.rows[0].user_id, code]
    );

    if (verification.rows.length === 0) {
      return res.status(400).json({ error: 'Invalid or expired code' });
    }

    await pool.query('UPDATE users_epoxy SET email_verified = TRUE WHERE user_id = $1', [user.rows[0].user_id]);
    await pool.query('UPDATE email_verifications_epoxy SET verified = TRUE WHERE verification_id = $1', [verification.rows[0].verification_id]);

    res.json({ message: 'Email verified successfully' });
  } catch (error) {
    console.error('Verify email error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

// Forgot password
exports.forgotPassword = async (req, res) => {
  const { email } = req.body;

  try {
    const user = await pool.query('SELECT * FROM users_epoxy WHERE email = $1', [email]);
    
    if (user.rows.length === 0) {
      // Don't reveal if email exists
      return res.json({ message: 'If email exists, reset link will be sent' });
    }

    const resetToken = require('crypto').randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await pool.query(
      'INSERT INTO password_resets_epoxy (user_id, reset_token, expires_at) VALUES ($1, $2, $3)',
      [user.rows[0].user_id, resetToken, expiresAt]
    );

    // Send password reset email
    sendEmail(email, 'passwordReset', {
      first_name: user.rows[0].first_name,
      reset_token: resetToken
    }).catch(err => console.error('Email error:', err));

    res.json({ message: 'If email exists, reset link will be sent' });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

// Reset password
exports.resetPassword = async (req, res) => {
  const { token, password } = req.body;

  try {
    const reset = await pool.query(
      `SELECT * FROM password_resets_epoxy WHERE reset_token = $1 AND used = FALSE AND expires_at > NOW()`,
      [token]
    );

    if (reset.rows.length === 0) {
      return res.status(400).json({ error: 'Invalid or expired reset token' });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    await pool.query('UPDATE users_epoxy SET password_hash = $1 WHERE user_id = $2', [passwordHash, reset.rows[0].user_id]);
    await pool.query('UPDATE password_resets_epoxy SET used = TRUE WHERE reset_id = $1', [reset.rows[0].reset_id]);

    res.json({ message: 'Password reset successfully' });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};
