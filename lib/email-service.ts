import nodemailer from 'nodemailer'

// ==================== إعداد البريد ====================
// بدنا نستخدم Gmail مع App Password اللي عطيتني
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER || 'wafistore001@gmail.com',
    pass: process.env.EMAIL_PASSWORD || 'kklp bywt jxfd ndvu',
  },
})

// ==================== إرسال OTP ====================
// الهدف: إرسال رسالة بريد فيها كود OTP (6 أرقام)
export const sendOtpEmail = async (
  email: string,
  code: string
): Promise<{ success: boolean; error?: string }> => {
  try {
    if (!email.trim() || !code.trim()) {
      return { success: false, error: 'البريد والكود مطلوبان' }
    }

    // محتوى الرسالة بالعربية وحلو الشكل
    const htmlContent = `
      <!DOCTYPE html>
      <html dir="rtl" lang="ar">
      <head>
        <meta charset="UTF-8">
        <style>
          body {
            font-family: Arial, sans-serif;
            background-color: #f5f5f5;
            direction: rtl;
          }
          .container {
            max-width: 600px;
            margin: 0 auto;
            background-color: #ffffff;
            padding: 40px;
            border-radius: 8px;
            box-shadow: 0 2px 8px rgba(0,0,0,0.1);
          }
          .header {
            text-align: center;
            margin-bottom: 30px;
          }
          .logo {
            font-size: 28px;
            font-weight: bold;
            color: #FF6B35;
          }
          .content {
            text-align: right;
            color: #333;
            line-height: 1.6;
          }
          .code-box {
            background-color: #FF6B35;
            color: #ffffff;
            padding: 20px;
            border-radius: 8px;
            text-align: center;
            margin: 30px 0;
            font-size: 36px;
            font-weight: bold;
            letter-spacing: 8px;
            font-family: 'Courier New', monospace;
          }
          .expiry {
            background-color: #fff3cd;
            border-right: 4px solid #ffc107;
            padding: 15px;
            margin: 20px 0;
            border-radius: 4px;
            text-align: right;
            color: #856404;
          }
          .footer {
            text-align: center;
            margin-top: 40px;
            padding-top: 20px;
            border-top: 1px solid #eee;
            font-size: 12px;
            color: #999;
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <div class="logo">🛍️ Wafi Store</div>
          </div>
          
          <div class="content">
            <p>مرحباً،</p>
            
            <p>شكراً لك على اختيارك Wafi Store! استخدم الرمز التالي للتحقق من حسابك:</p>
            
            <div class="code-box">${code}</div>
            
            <div class="expiry">
              <strong>⚠️ تنبيه:</strong> صلاحية هذا الرمز 10 دقائق فقط. لا تشاركه مع أحد!
            </div>
            
            <p>إذا لم تقم بطلب هذا الرمز، يرجى تجاهل هذه الرسالة.</p>
            
            <p>مع أطيب التحيات،<br><strong>فريق Wafi Store</strong></p>
          </div>
          
          <div class="footer">
            <p>© 2024 Wafi Store. جميع الحقوق محفوظة.</p>
          </div>
        </div>
      </body>
      </html>
    `

    // إرسال الرسالة
    const info = await transporter.sendMail({
      from: process.env.EMAIL_USER || 'wafistore001@gmail.com',
      to: email,
      subject: '🔐 رمز التحقق الخاص بك - Wafi Store',
      html: htmlContent,
    })

    console.log(`[sendOtpEmail] ✅ تم إرسال OTP إلى ${email}`)
    console.log(`[sendOtpEmail] Message ID: ${info.messageId}`)

    return { success: true }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'خطأ غير متوقع'
    console.error('[sendOtpEmail] 🔴 Error:', msg)
    return { success: false, error: msg }
  }
}
