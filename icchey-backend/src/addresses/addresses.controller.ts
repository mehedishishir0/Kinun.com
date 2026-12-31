import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import type { JwtPayload } from "../auth/interfaces/auth.interface";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { AddressesService } from "./addresses.service";
import {
  CheckoutPreviewDto,
  CreateAddressDto,
  UpdateAddressDto,
} from "./dto/address.dto";

@Controller()
@UseGuards(JwtAuthGuard)
export class AddressesController {
  constructor(private readonly addressesService: AddressesService) {}

  @Get("account/addresses")
  async listAddresses(@CurrentUser() user: JwtPayload) {
    const addresses = await this.addressesService.listAddresses(user.sub);
    return { addresses };
  }

  @Post("account/addresses")
  async createAddress(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreateAddressDto
  ) {
    const address = await this.addressesService.createAddress(user.sub, dto);
    return { address };
  }

  @Patch("account/addresses/:id")
  async updateAddress(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Body() dto: UpdateAddressDto
  ) {
    const address = await this.addressesService.updateAddress(
      user.sub,
      id,
      dto
    );
    return { address };
  }

  @Patch("account/addresses/:id/default")
  async setDefaultAddress(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string
  ) {
    const address = await this.addressesService.setDefaultAddress(user.sub, id);
    return { address };
  }

  @Delete("account/addresses/:id")
  @HttpCode(HttpStatus.OK)
  async deleteAddress(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string
  ) {
    return this.addressesService.deleteAddress(user.sub, id);
  }

  @Post("checkout/preview")
  @HttpCode(HttpStatus.OK)
  async previewCheckout(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CheckoutPreviewDto
  ) {
    return this.addressesService.buildCheckoutPreview(user.sub, dto);
  }
}
