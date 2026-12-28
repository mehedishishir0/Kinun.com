import { IsEmail, Length, Matches } from "class-validator";

export class VerifyEmailDto {
  @IsEmail({}, { message: "Please enter a valid email address." })
  email: string;

  @Length(6, 6, { message: "OTP code must be 6 digits." })
  @Matches(/^\d{6}$/, { message: "OTP code must contain digits only." })
  code: string;
}
