import { IsNotEmpty, IsString } from "class-validator";

export class DeleteStoreDto {
  @IsString()
  @IsNotEmpty({ message: "Type DELETE to confirm." })
  confirmation!: string;
}
