import { IsNotEmpty, IsString, MaxLength } from "class-validator";

export class ForgotPasswordDto {
  @IsString()
  @IsNotEmpty({ message: "Email or mobile number is required." })
  @MaxLength(120)
  identifier: string;
}
