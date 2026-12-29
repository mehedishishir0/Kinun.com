import { IsBoolean } from "class-validator";

export class UpdateStorePauseDto {
  @IsBoolean({ message: "isPaused must be a boolean value." })
  isPaused!: boolean;
}
