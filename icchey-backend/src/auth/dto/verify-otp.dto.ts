import { IsNotEmpty, IsString, Length, Matches, MaxLength } from "class-validator";

export class VerifyOtpDto {
  @IsString()
  @IsNotEmpty({ message: "Email or mobile number is required." })
  @MaxLength(120)
  identifier: string;

  @IsString()
  @Length(6, 6, { message: "OTP code must be 6 digits." })
  @Matches(/^\d{6}$/, { message: "OTP code must contain digits only." })
  code: string;
}
