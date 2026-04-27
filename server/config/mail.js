const nodemailer = require('nodemailer');

// Create transporter based on environment configuration
const createTransporter = () => {
  const user = process.env.MAIL_USER;
  const password = process.env.MAIL_PASSWORD;

  // If email credentials are not configured, return null
  if (!user || !password) {
    console.warn('⚠️ Email service not configured. Set MAIL_USER and MAIL_PASSWORD in .env');
    return null;
  }

  // Use host/port config (Mailtrap, SendGrid, etc.) if MAIL_HOST is set
  if (process.env.MAIL_HOST) {
    return nodemailer.createTransport({
      host: process.env.MAIL_HOST,
      port: parseInt(process.env.MAIL_PORT) || 587,
      secure: process.env.MAIL_SECURE === 'true',
      auth: { user, pass: password },
    });
  }

  // Fall back to service-based config (Gmail, Outlook, Yahoo, etc.)
  return nodemailer.createTransport({
    service: process.env.MAIL_SERVICE || 'gmail',
    auth: { user, pass: password },
  });
};

// Send share link email
const sendShareEmail = async (recipient, shareLink, fileNames, expiresAt, { senderName, maxDownloads } = {}) => {
  try {
    const transporter = createTransporter();
    
    // If no transporter, skip email (development mode without email config)
    if (!transporter) {
      console.log(`ℹ️ Email would be sent to: ${recipient}`);
      return { sent: false, reason: 'Email service not configured' };
    }

    const fromName = process.env.MAIL_FROM_NAME || 'Document Share App';
    const senderEmail = process.env.MAIL_USER;

    // Calculate days until expiration
    const daysUntilExpiry = Math.ceil((new Date(expiresAt) - new Date()) / (1000 * 60 * 60 * 24));

    const mailOptions = {
      from: `${fromName} <${senderEmail}>`,
      to: recipient,
      subject: 'You have received a file',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background-color: #f0f4f8; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
            <h2 style="color: #2c3e50; margin-top: 0;">📄 Documents Shared with You</h2>
            <p style="color: #555; margin: 0;">${senderName || 'Someone'} has shared files with you. Click the button below to access them.</p>
          </div>

          <div style="background-color: #f9f9f9; padding: 15px; border-left: 4px solid #27ae60; margin-bottom: 20px;">
            <h3 style="color: #27ae60; margin-top: 0;">Shared Files:</h3>
            <ul style="color: #555; margin: 0; padding-left: 20px;">
              ${fileNames.map(name => `<li style="margin-bottom: 5px;">${name}</li>`).join('')}
            </ul>
          </div>

          <div style="background-color: #fff3cd; padding: 15px; border-radius: 6px; margin-bottom: 20px; border-left: 4px solid #ff9800;">
            <h3 style="color: #ff9800; margin-top: 0;">⚠️ Important - Download Limit:</h3>
            <p style="color: #555; margin: 0;">
              <strong>This link can be used ${(maxDownloads || 1) === 1 ? 'only ONCE' : `up to ${maxDownloads} times`}.</strong> After reaching the download limit, the link will automatically expire and cannot be used again.
            </p>
          </div>

          <div style="text-align: center; margin-bottom: 20px;">
            <a href="${shareLink}" style="display: inline-block; background-color: #27ae60; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 16px;">
              📥 Access Files
            </a>
          </div>

          <div style="background-color: #ecf0f1; padding: 15px; border-radius: 6px; margin-bottom: 20px;">
            <p style="color: #555; margin-top: 0; margin-bottom: 10px;"><strong>Link Details:</strong></p>
            <ul style="color: #666; margin: 0; padding-left: 20px; font-size: 14px;">
              <li>Expires in: ${daysUntilExpiry} day(s)</li>
              <li>Expires at: ${new Date(expiresAt).toLocaleString()}</li>
              <li>Download limit: ${maxDownloads || 1} time(s)</li>
              <li>Usage: ${(maxDownloads || 1) === 1 ? 'One-time only' : `Up to ${maxDownloads} downloads`}</li>
            </ul>
          </div>

          <div style="color: #999; font-size: 12px; text-align: center; margin-top: 20px; padding-top: 20px; border-top: 1px solid #ddd;">
            <p style="margin: 0;">This is an automated message. Please do not reply to this email.</p>
            <p style="margin: 5px 0 0 0;">If you have any issues accessing the files, contact the sender directly.</p>
          </div>
        </div>
      `,
    };

    await transporter.sendMail(mailOptions);
    return { sent: true };
  } catch (error) {
    console.error('Error sending email:', error);
    return { sent: false, reason: error.message };
  }
};

module.exports = {
  sendShareEmail,
  createTransporter,
};
