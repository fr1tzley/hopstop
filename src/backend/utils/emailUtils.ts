import nodemailer from 'nodemailer'
import * as dotenv from 'dotenv'

dotenv.config()

 let transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.GMAIL_SENDER_EMAIL, 
      pass: process.env.GMAIL_APP_PASSWORD,
    },
  });

  
export async function sendEmail(content: any, to: string, from: string) {
  const mailOptions = {
    from: from, 
    to: to, 
    subject: content.subject, 
    text: content.text,
    html: content.html
  }
try {
    let info = await transporter.sendMail(mailOptions);
    console.log('Message sent: %s', info.messageId);
  } catch (error) {
    console.error('Error sending email: ', error);
  }
}