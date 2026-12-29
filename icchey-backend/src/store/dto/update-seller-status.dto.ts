import { IsIn, IsOptional, IsString, MaxLength } from "class-validator";

export class UpdateSellerStatusDto {
  @IsIn(["PENDING", "APPROVED", "SUSPENDED", "REJECTED"], {
    message: "Status must be PENDING, APPROVED, SUSPENDED, or REJECTED.",
  })
  status!: "PENDING" | "APPROVED" | "SUSPENDED" | "REJECTED";

  @IsOptional()
  @IsString()
  @MaxLength(300, { message: "Reason must be 300 characters or less." })
  rejectionReason?: string;
}
