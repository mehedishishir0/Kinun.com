import { IsNotEmpty, IsString, MaxLength, MinLength } from "class-validator";

export class ChangePasswordDto {
  @IsString()
  @IsNotEmpty({ message: "Current password is required." })
  @MaxLength(128)
  currentPassword!: string;

  @IsString()
  @MinLength(6, { message: "New password must be at least 6 characters." })
  @MaxLength(128)
  newPassword!: string;
}
