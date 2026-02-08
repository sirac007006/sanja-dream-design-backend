const nodemailer = require('nodemailer');

// Create transporter
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: process.env.SMTP_PORT || 587,
  secure: false, // true for 465, false for other ports
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

// Email templates
const emailTemplates = {
  // Welcome email with 50 bonus points
  welcome: (user) => ({
    subject: '🎉 Dobrodošli u Sanja Dream Design!',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: 'Arial', sans-serif; line-height: 1.6; color: #2a2d3e; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #505d77, #b8a9c9); padding: 30px; text-align: center; color: white; border-radius: 10px 10px 0 0; }
          .content { background: #f7f2ed; padding: 30px; border-radius: 0 0 10px 10px; }
          .points-badge { background: #c4a882; color: white; padding: 15px 30px; border-radius: 50px; display: inline-block; font-size: 18px; font-weight: bold; margin: 20px 0; }
          .button { background: #505d77; color: white; padding: 15px 40px; text-decoration: none; border-radius: 50px; display: inline-block; margin: 20px 0; }
          .footer { text-align: center; margin-top: 30px; color: #666; font-size: 12px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Dobrodošli, ${user.first_name}!</h1>
          </div>
          <div class="content">
            <p>Zdravo ${user.first_name},</p>
            <p>Hvala što ste se pridružili Sanja Dream Design porodici! ✨</p>
            
            <div style="text-align: center;">
              <div class="points-badge">🎁 50 Loyalty Poena</div>
            </div>
            
            <p>Kao pozdrav, poklanjamo vam <strong>50 loyalty poena</strong> (vrednost €0.50) koje možete iskoristiti na prvoj kupovini!</p>
            
            <h3>Kako funkcioniše Loyalty program:</h3>
            <ul>
              <li>💰 Zaradite <strong>10% loyalty poena</strong> na svaku kupovinu</li>
              <li>💎 1 poen = €0.01</li>
              <li>🎯 Iskoristite do 30% popusta po porudžbini</li>
            </ul>
            
            <div style="text-align: center;">
              <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}/proizvodi" class="button">
                Počnite kupovinu
              </a>
            </div>
            
            <p>Svi naši proizvodi su ručno rađeni sa ljubavlju i pažnjom. Svaki komad je jedinstven! 💕</p>
          </div>
          <div class="footer">
            <p>Sanja Dream Design © 2026</p>
            <p>Podgorica, Crna Gora</p>
          </div>
        </div>
      </body>
      </html>
    `
  }),

  // Order confirmation
  orderConfirmation: (order, items) => ({
    subject: `✅ Porudžbina potvrđena #${order.order_number}`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: 'Arial', sans-serif; line-height: 1.6; color: #2a2d3e; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #505d77, #b8a9c9); padding: 30px; text-align: center; color: white; border-radius: 10px 10px 0 0; }
          .content { background: #f7f2ed; padding: 30px; }
          .order-number { font-size: 24px; font-weight: bold; color: #c4a882; }
          .item { padding: 15px; border-bottom: 1px solid #d8d0c3; }
          .total { font-size: 20px; font-weight: bold; padding: 15px; background: white; border-radius: 10px; margin-top: 20px; }
          .points { background: #c4a882; color: white; padding: 10px 20px; border-radius: 50px; display: inline-block; margin-top: 10px; }
          .tracking { background: #505d77; color: white; padding: 15px 40px; text-decoration: none; border-radius: 50px; display: inline-block; margin: 20px 0; }
          .footer { text-align: center; margin-top: 30px; color: #666; font-size: 12px; }
          .note { background: #fef3cd; padding: 15px; border-left: 4px solid #f5c842; margin: 20px 0; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>✅ Porudžbina Potvrđena!</h1>
          </div>
          <div class="content">
            <p>Zdravo ${order.shipping_first_name},</p>
            <p>Hvala na porudžbini! Vaša porudžbina je uspešno primljena.</p>
            
            <div class="order-number">Broj porudžbine: #${order.order_number}</div>
            
            <h3>Stavke:</h3>
            ${items.map(item => `
              <div class="item">
                <strong>${item.product_name}</strong><br>
                Količina: ${item.quantity} × €${item.price} = €${(item.quantity * item.price).toFixed(2)}
              </div>
            `).join('')}
            
            <div class="total">
              Ukupno: €${order.total_amount}
            </div>
            
            ${order.points_earned > 0 ? `
              <div style="text-align: center;">
                <div class="points">⭐ Zaradili ste ${order.points_earned} loyalty poena!</div>
              </div>
            ` : ''}
            
            <h3>Dostava:</h3>
            <p>
              ${order.shipping_first_name} ${order.shipping_last_name}<br>
              ${order.shipping_address}<br>
              ${order.shipping_city}, ${order.shipping_postal_code}<br>
              📞 ${order.shipping_phone}
            </p>
            
            <div class="note">
              <strong>⚠️ NAPOMENA:</strong> Ovo nije fiskalni račun. Fiskalni račun ćete dobiti pri dostavi.
            </div>
            
            <div style="text-align: center;">
              <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}/pracenje/${order.order_number}" class="tracking">
                Pratite porudžbinu
              </a>
            </div>
            
            <p>Obavestićemo vas o svakom koraku isporuke! 📦</p>
          </div>
          <div class="footer">
            <p>Sanja Dream Design © 2026</p>
            <p>Za pitanja: info@sanjadreamdesign.com</p>
          </div>
        </div>
      </body>
      </html>
    `
  }),

  // Order status update
  orderStatusUpdate: (order, status, description, location) => {
    const statusTexts = {
      pending: { icon: '⏳', text: 'Na čekanju', color: '#ffc107' },
      confirmed: { icon: '✅', text: 'Potvrđena', color: '#17a2b8' },
      processing: { icon: '📦', text: 'U obradi', color: '#007bff' },
      shipped: { icon: '🚚', text: 'Poslata', color: '#6f42c1' },
      delivered: { icon: '🎉', text: 'Dostavljena', color: '#28a745' },
      cancelled: { icon: '❌', text: 'Otkazana', color: '#dc3545' }
    };
    
    const statusInfo = statusTexts[status] || statusTexts.pending;
    
    return {
      subject: `${statusInfo.icon} Porudžbina #${order.order_number} - ${statusInfo.text}`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: 'Arial', sans-serif; line-height: 1.6; color: #2a2d3e; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: ${statusInfo.color}; padding: 30px; text-align: center; color: white; border-radius: 10px 10px 0 0; }
            .content { background: #f7f2ed; padding: 30px; border-radius: 0 0 10px 10px; }
            .status-badge { background: ${statusInfo.color}; color: white; padding: 15px 30px; border-radius: 50px; display: inline-block; font-size: 18px; margin: 20px 0; }
            .tracking { background: #505d77; color: white; padding: 15px 40px; text-decoration: none; border-radius: 50px; display: inline-block; margin: 20px 0; }
            .footer { text-align: center; margin-top: 30px; color: #666; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>${statusInfo.icon} Ažuriranje Statusa</h1>
            </div>
            <div class="content">
              <p>Zdravo ${order.shipping_first_name},</p>
              <p>Vaša porudžbina <strong>#${order.order_number}</strong> ima novo ažuriranje:</p>
              
              <div style="text-align: center;">
                <div class="status-badge">${statusInfo.text}</div>
              </div>
              
              ${description ? `<p><strong>${description}</strong></p>` : ''}
              ${location ? `<p>📍 Lokacija: ${location}</p>` : ''}
              
              <div style="text-align: center;">
                <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}/pracenje/${order.order_number}" class="tracking">
                  Pratite porudžbinu uživo
                </a>
              </div>
            </div>
            <div class="footer">
              <p>Sanja Dream Design © 2026</p>
            </div>
          </div>
        </body>
        </html>
      `
    };
  },

  // Newsletter subscription confirmation
  newsletter: (email) => ({
    subject: '📬 Prijavljeni ste na Sanja Dream Design Newsletter',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: 'Arial', sans-serif; line-height: 1.6; color: #2a2d3e; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #505d77, #b8a9c9); padding: 30px; text-align: center; color: white; border-radius: 10px 10px 0 0; }
          .content { background: #f7f2ed; padding: 30px; border-radius: 0 0 10px 10px; }
          .footer { text-align: center; margin-top: 30px; color: #666; font-size: 12px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>📬 Dobrodošli!</h1>
          </div>
          <div class="content">
            <p>Hvala što ste se prijavili na naš newsletter! 🎉</p>
            <p>Biće vam prvi obavešteni o:</p>
            <ul>
              <li>✨ Novim kolekcijama</li>
              <li>🏷️ Ekskluzivnim akcijama</li>
              <li>🎁 Posebnim ponudama</li>
              <li>💎 Unikatnim komadima</li>
            </ul>
            <p>Ostanite u toku sa najnovijim trendovima u epoxy nakitu!</p>
          </div>
          <div class="footer">
            <p>Sanja Dream Design © 2026</p>
            <p><a href="#">Odjavi se</a></p>
          </div>
        </div>
      </body>
      </html>
    `
  })
};

const sendEmail = async (to, template, data) => {
  try {
    let emailContent;

    if (template === 'orderConfirmation') {
      emailContent = emailTemplates.orderConfirmation(
        data.order,
        data.items
      );
    } else if (template === 'orderStatusUpdate') {
      emailContent = emailTemplates.orderStatusUpdate(
        data.order,
        data.status,
        data.description,
        data.location
      );
    } else {
      emailContent = emailTemplates[template](data);
    }

    const mailOptions = {
      from: `"Sanja Dream Design" <${process.env.SMTP_USER}>`,
      to,
      subject: emailContent.subject,
      html: emailContent.html,
    };

    const info = await transporter.sendMail(mailOptions);
    console.log('✓ Email sent:', info.messageId);
    return { success: true };
  } catch (error) {
    console.error('✗ Email error:', error);
    return { success: false, error: error.message };
  }
};



module.exports = {
  sendEmail,
  emailTemplates,
};

  // Email verification
  verification: (data) => ({
    subject: '✉️ Potvrdi svoju email adresu',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: 'Arial', sans-serif; line-height: 1.6; color: #2a2d3e; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #505d77, #b8a9c9); padding: 30px; text-align: center; color: white; border-radius: 10px 10px 0 0; }
          .content { background: #f7f2ed; padding: 30px; border-radius: 0 0 10px 10px; text-align: center; }
          .code { background: #505d77; color: white; font-size: 32px; font-weight: bold; padding: 20px; border-radius: 10px; letter-spacing: 8px; margin: 30px 0; display: inline-block; }
          .footer { text-align: center; margin-top: 30px; color: #666; font-size: 12px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Potvrdi Email Adresu</h1>
          </div>
          <div class="content">
            <p>Zdravo ${data.first_name},</p>
            <p>Tvoj verifikacioni kod je:</p>
            
            <div class="code">${data.code}</div>
            
            <p>Kod ističe za <strong>15 minuta</strong>.</p>
            <p>Ako nisi zatražio ovaj kod, ignoriši ovaj email.</p>
          </div>
          <div class="footer">
            <p>Sanja Dream Design © 2026</p>
          </div>
        </div>
      </body>
      </html>
    `
  });

  // Password reset
  passwordReset: (data) => ({
    subject: '🔑 Resetuj svoju lozinku',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: 'Arial', sans-serif; line-height: 1.6; color: #2a2d3e; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #505d77, #b8a9c9); padding: 30px; text-align: center; color: white; border-radius: 10px 10px 0 0; }
          .content { background: #f7f2ed; padding: 30px; border-radius: 0 0 10px 10px; }
          .button { background: #505d77; color: white; padding: 15px 40px; text-decoration: none; border-radius: 50px; display: inline-block; margin: 20px 0; }
          .footer { text-align: center; margin-top: 30px; color: #666; font-size: 12px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Resetuj Lozinku</h1>
          </div>
          <div class="content">
            <p>Zdravo ${data.first_name},</p>
            <p>Zatražio si resetovanje lozinke. Klikni na dugme ispod da kreiraš novu lozinku:</p>
            
            <div style="text-align: center;">
              <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}/reset-password/${data.reset_token}" class="button">
                Resetuj Lozinku
              </a>
            </div>
            
            <p>Link ističe za <strong>1 sat</strong>.</p>
            <p>Ako nisi zatražio resetovanje, ignoriši ovaj email.</p>
          </div>
          <div class="footer">
            <p>Sanja Dream Design © 2026</p>
          </div>
        </div>
      </body>
      </html>
    `
  })

