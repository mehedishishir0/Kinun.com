import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  UseGuards,
} from "@nestjs/common";
import { Role } from "@prisma/client";
import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { CustomersService } from "./customers.service";
import { UpdateCustomerStatusDto } from "./dto/update-customer-status.dto";

@Controller("admin/customers")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

  @Get()
  async list(@Query("q") q?: string, @Query("status") status?: string) {
    const customers = await this.customersService.listCustomers({ q, status });
    return { customers };
  }

  @Get(":id")
  async getOne(@Param("id") id: string) {
    const customer = await this.customersService.getCustomer(id);
    return { customer };
  }

  @Patch(":id/status")
  async updateStatus(
    @Param("id") id: string,
    @Body() dto: UpdateCustomerStatusDto
  ) {
    const customer = await this.customersService.setCustomerActive(
      id,
      dto.isActive
    );
    return { customer };
  }

  @Patch(":id/unlock")
  async unlock(@Param("id") id: string) {
    const customer = await this.customersService.unlockCustomer(id);
    return { customer };
  }
}
