import {
  IsEmail,
  IsNotEmpty,
  IsString,
  MaxLength,
  MinLength,
} from "class-validator";

export class RegisterDto {
  @IsString()
  @IsNotEmpty({ message: "First name is required." })
  @MaxLength(60)
  firstName: string;

  @IsString()
  @IsNotEmpty({ message: "Last name is required." })
  @MaxLength(60)
  lastName: string;

  @IsEmail({}, { message: "Please enter a valid email address." })
  email: string;

  @IsString()
  @IsNotEmpty({ message: "Mobile number is required." })
  @MaxLength(20)
  phone: string;

  @IsString()
  @MinLength(6, { message: "Password must be at least 6 characters." })
  @MaxLength(128)
  password: string;
}
