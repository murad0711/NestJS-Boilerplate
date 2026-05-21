import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class SmsService {
  constructor(private configService: ConfigService) {}

  async sendOtp(phone: string, otp: string) {
    // In a real application, you would integrate a real SMS gateway like Twilio, MessageBird, etc.
    // For this boilerplate, we'll just log it to the console.
    
    console.log(`\n================= SMS SIMULATION =================`);
    console.log(`To: ${phone}`);
    console.log(`Message: Your OTP is ${otp}. It will expire in 10 minutes.`);
    console.log(`==================================================\n`);
    
    return true;
  }
}
