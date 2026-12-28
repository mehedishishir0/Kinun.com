import { IsNotEmpty, IsString, MaxLength, MinLength } from "class-validator";

export class ResetPasswordDto {
  @IsString()
  @IsNotEmpty({ message: "Reset token is required." })
  resetToken: string;

  @IsString()
  @MinLength(6, { message: "Password must be at least 6 characters." })
  @MaxLength(128)
  newPassword: string;
}
