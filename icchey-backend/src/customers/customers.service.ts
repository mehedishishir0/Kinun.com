import { Injectable, NotFoundException } from "@nestjs/common";
import { Role, type Prisma, type User } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";

export interface AdminCustomerItem {
  id: string;
  name: string;
  firstName: string;
  lastName: string;
  initials: string;
  avatarUrl: string | null;
  email: string;
  phone: string;
  isVerified: boolean;
  isActive: boolean;
  status: "ACTIVE" | "BLOCKED";
  isLocked: boolean;
  lockedUntil: Date | null;
  failedLoginAttempts: number;
  joinedAt: Date;
  totalOrders: number;
  confirmedOrders: number;
  cancelledOrders: number;
  totalSpent: number;
}

@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService) {}

  async listCustomers(params: {
    q?: string;
    status?: string;
  }): Promise<AdminCustomerItem[]> {
    const where: Prisma.UserWhereInput = {
      role: Role.CUSTOMER,
    };

    if (params.status === "ACTIVE") {
      where.isActive = true;
    } else if (params.status === "BLOCKED") {
      where.isActive = false;
    }

    if (params.q?.trim()) {
      const needle = params.q.trim();
      where.OR = [
        { firstName: { contains: needle, mode: "insensitive" } },
        { lastName: { contains: needle, mode: "insensitive" } },
        { email: { contains: needle, mode: "insensitive" } },
        { phone: { contains: needle, mode: "insensitive" } },
      ];
    }

    const users = await this.prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
    });

    return users.map((user) => this.toAdminCustomer(user));
  }

  async getCustomer(id: string): Promise<AdminCustomerItem> {
    const user = await this.prisma.user.findFirst({
      where: { id, role: Role.CUSTOMER },
    });
    if (!user) {
      throw new NotFoundException("Customer not found.");
    }
    return this.toAdminCustomer(user);
  }

  async setCustomerActive(
    id: string,
    isActive: boolean
  ): Promise<AdminCustomerItem> {
    const existing = await this.prisma.user.findFirst({
      where: { id, role: Role.CUSTOMER },
    });
    if (!existing) {
      throw new NotFoundException("Customer not found.");
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (!isActive) {
        await tx.refreshToken.updateMany({
          where: { userId: existing.id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }

      return tx.user.update({
        where: { id: existing.id },
        data: {
          isActive,
          ...(isActive ? { failedLoginAttempts: 0, lockedUntil: null } : {}),
        },
      });
    });

    return this.toAdminCustomer(updated);
  }

  async unlockCustomer(id: string): Promise<AdminCustomerItem> {
    const existing = await this.prisma.user.findFirst({
      where: { id, role: Role.CUSTOMER },
    });
    if (!existing) {
      throw new NotFoundException("Customer not found.");
    }

    const updated = await this.prisma.user.update({
      where: { id: existing.id },
      data: {
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
    });

    return this.toAdminCustomer(updated);
  }

  private toAdminCustomer(user: User): AdminCustomerItem {
    const name = `${user.firstName} ${user.lastName}`.trim() || "Customer";
    const initials =
      `${user.firstName[0] ?? ""}${user.lastName[0] ?? ""}`.toUpperCase() ||
      "CU";
    const isLocked = Boolean(
      user.lockedUntil && user.lockedUntil.getTime() > Date.now()
    );

    return {
      id: user.id,
      name,
      firstName: user.firstName,
      lastName: user.lastName,
      initials,
      avatarUrl: user.avatarUrl,
      email: user.email,
      phone: user.phone ?? "—",
      isVerified: user.isVerified,
      isActive: user.isActive,
      status: user.isActive ? "ACTIVE" : "BLOCKED",
      isLocked,
      lockedUntil: isLocked ? user.lockedUntil : null,
      failedLoginAttempts: user.failedLoginAttempts,
      joinedAt: user.createdAt,
      totalOrders: 0,
      confirmedOrders: 0,
      cancelledOrders: 0,
      totalSpent: 0,
    };
  }
}
