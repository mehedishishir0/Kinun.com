import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma, type Category } from "@prisma/client";
import { slugifyStoreName } from "../common/utils/slug.util";
import { PrismaService } from "../prisma/prisma.service";
import {
  type UploadedImageFile,
  UploadService,
} from "../upload/upload.service";
import type {
  SpecAttributeDto,
  VariantAttributeDto,
} from "./dto/category-attributes.dto";
import type { CreateCategoryDto } from "./dto/create-category.dto";
import type { UpdateCategoryDto } from "./dto/update-category.dto";

export interface CategoryParentRef {
  id: string;
  name: string;
  slug: string;
}

export interface SafeCategory {
  id: string;
  name: string;
  slug: string;
  imageUrl: string | null;
  colorKey: string | null;
  parentId: string | null;
  parent: CategoryParentRef | null;
  childrenCount: number;
  variantAttributes: VariantAttributeDto[];
  specAttributes: SpecAttributeDto[];
  isActive: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

type CategoryWithMeta = Category & {
  parent: CategoryParentRef | null;
  _count: { children: number };
};

@Injectable()
export class CategoriesService {
  private publicCache: SafeCategory[] | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly uploadService: UploadService
  ) {}

  private invalidatePublicCache(): void {
    this.publicCache = null;
  }

  async listPublicCategories(): Promise<SafeCategory[]> {
    if (this.publicCache) {
      return this.publicCache;
    }
    const rows = await this.prisma.category.findMany({
      where: { isActive: true },
      include: {
        parent: { select: { id: true, name: true, slug: true } },
        _count: { select: { children: true } },
      },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    });
    const mapped = rows.map((row) => this.toSafeCategory(row));
    this.publicCache = mapped;
    return mapped;
  }

  async getCategoryAttributes(idOrSlug: string) {
    const row = await this.prisma.category.findFirst({
      where: {
        isActive: true,
        OR: [{ id: idOrSlug }, { slug: idOrSlug }],
      },
    });
    if (!row) {
      throw new NotFoundException("Category not found.");
    }

    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      variantAttributes: this.parseVariantAttributes(row.variantAttributes),
      specAttributes: this.parseSpecAttributes(row.specAttributes),
    };
  }

  async listAdminCategories(): Promise<SafeCategory[]> {
    const rows = await this.prisma.category.findMany({
      include: {
        parent: { select: { id: true, name: true, slug: true } },
        _count: { select: { children: true } },
      },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    });
    return rows.map((row) => this.toSafeCategory(row));
  }

  async createCategory(dto: CreateCategoryDto): Promise<SafeCategory> {
    const name = dto.name.trim();
    if (!name) {
      throw new BadRequestException("Category name is required.");
    }

    const parentId = dto.parentId?.trim() || null;
    if (parentId) {
      await this.assertParentExists(parentId);
    }

    const slug = await this.generateUniqueSlug(name);
    const variantAttributes = this.sanitizeVariantAttributes(
      dto.variantAttributes ?? []
    );
    const specAttributes = this.sanitizeSpecAttributes(
      dto.specAttributes ?? []
    );

    const created = await this.prisma.category.create({
      data: {
        name,
        slug,
        colorKey: dto.colorKey?.trim() || null,
        parentId,
        isActive: dto.isActive ?? true,
        sortOrder: dto.sortOrder ?? 0,
        variantAttributes: variantAttributes as unknown as Prisma.InputJsonValue,
        specAttributes: specAttributes as unknown as Prisma.InputJsonValue,
      },
      include: {
        parent: { select: { id: true, name: true, slug: true } },
        _count: { select: { children: true } },
      },
    });

    this.invalidatePublicCache();
    return this.toSafeCategory(created);
  }

  async updateCategory(
    id: string,
    dto: UpdateCategoryDto
  ): Promise<SafeCategory> {
    const existing = await this.prisma.category.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException("Category not found.");
    }

    const data: Prisma.CategoryUpdateInput = {};

    if (dto.name !== undefined) {
      const name = dto.name.trim();
      if (!name) {
        throw new BadRequestException("Category name is required.");
      }
      data.name = name;
    }

    if (dto.parentId !== undefined) {
      const nextParentId = dto.parentId?.trim() || null;
      if (nextParentId === id) {
        throw new BadRequestException("A category cannot be its own parent.");
      }
      if (nextParentId) {
        await this.assertNoCycle(id, nextParentId);
        data.parent = { connect: { id: nextParentId } };
      } else {
        data.parent = { disconnect: true };
      }
    }

    if (dto.colorKey !== undefined) {
      data.colorKey = dto.colorKey?.trim() || null;
    }

    if (dto.isActive !== undefined) {
      data.isActive = dto.isActive;
    }

    if (dto.sortOrder !== undefined) {
      data.sortOrder = dto.sortOrder;
    }

    if (dto.variantAttributes !== undefined) {
      const clean = this.sanitizeVariantAttributes(dto.variantAttributes);
      data.variantAttributes = clean as unknown as Prisma.InputJsonValue;
    }

    if (dto.specAttributes !== undefined) {
      const clean = this.sanitizeSpecAttributes(dto.specAttributes);
      data.specAttributes = clean as unknown as Prisma.InputJsonValue;
    }

    const updated = await this.prisma.category.update({
      where: { id },
      data,
      include: {
        parent: { select: { id: true, name: true, slug: true } },
        _count: { select: { children: true } },
      },
    });

    this.invalidatePublicCache();
    return this.toSafeCategory(updated);
  }

  async uploadImage(
    id: string,
    file: UploadedImageFile | undefined
  ): Promise<SafeCategory> {
    const existing = await this.prisma.category.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException("Category not found.");
    }

    const uploaded = await this.uploadService.uploadImage(file, "categories");

    const updated = await this.prisma.category.update({
      where: { id },
      data: {
        imageUrl: uploaded.url,
        imagePublicId: uploaded.publicId,
      },
      include: {
        parent: { select: { id: true, name: true, slug: true } },
        _count: { select: { children: true } },
      },
    });

    if (
      existing.imagePublicId &&
      existing.imagePublicId !== uploaded.publicId
    ) {
      await this.uploadService.deleteImage(existing.imagePublicId);
    }

    this.invalidatePublicCache();
    return this.toSafeCategory(updated);
  }

  async removeImage(id: string): Promise<SafeCategory> {
    const existing = await this.prisma.category.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException("Category not found.");
    }

    const updated = await this.prisma.category.update({
      where: { id },
      data: {
        imageUrl: null,
        imagePublicId: null,
      },
      include: {
        parent: { select: { id: true, name: true, slug: true } },
        _count: { select: { children: true } },
      },
    });

    await this.uploadService.deleteImage(existing.imagePublicId);
    this.invalidatePublicCache();
    return this.toSafeCategory(updated);
  }

  async deleteCategory(id: string): Promise<{ message: string }> {
    const existing = await this.prisma.category.findUnique({
      where: { id },
      include: { _count: { select: { children: true, products: true } } },
    });
    if (!existing) {
      throw new NotFoundException("Category not found.");
    }

    if (existing._count.children > 0) {
      throw new BadRequestException(
        "Remove or reassign subcategories before deleting this category."
      );
    }

    if (existing._count.products > 0) {
      throw new BadRequestException(
        "Cannot delete a category that has products. Hide it instead."
      );
    }

    await this.prisma.category.delete({ where: { id } });
    await this.uploadService.deleteImage(existing.imagePublicId);
    this.invalidatePublicCache();

    return { message: "Category deleted successfully." };
  }

  private async assertParentExists(parentId: string): Promise<void> {
    const parent = await this.prisma.category.findUnique({
      where: { id: parentId },
      select: { id: true },
    });
    if (!parent) {
      throw new BadRequestException("Selected parent category does not exist.");
    }
  }

  private async assertNoCycle(
    categoryId: string,
    targetParentId: string
  ): Promise<void> {
    const visited = new Set<string>([categoryId]);
    let currentId: string | null = targetParentId;

    while (currentId) {
      if (visited.has(currentId)) {
        throw new BadRequestException(
          "Cannot set a subcategory as its own parent."
        );
      }
      visited.add(currentId);
      const node: { parentId: string | null } | null =
        await this.prisma.category.findUnique({
          where: { id: currentId },
          select: { parentId: true },
        });
      if (!node) {
        throw new BadRequestException("Selected parent category does not exist.");
      }
      currentId = node.parentId;
    }
  }

  private async generateUniqueSlug(name: string): Promise<string> {
    const base = slugifyStoreName(name) || "category";
    let candidate = base;
    let suffix = 2;
    while (
      await this.prisma.category.findUnique({ where: { slug: candidate } })
    ) {
      candidate = `${base}-${suffix}`;
      suffix += 1;
    }
    return candidate;
  }

  private sanitizeVariantAttributes(
    input: VariantAttributeDto[]
  ): VariantAttributeDto[] {
    const seenKeys = new Set<string>();
    const result: VariantAttributeDto[] = [];

    for (const item of input) {
      const label = item.label.trim();
      const key = item.key.trim() || label;
      if (!label || !key) continue;

      const normalizedKey = key.toLowerCase();
      if (seenKeys.has(normalizedKey)) {
        throw new BadRequestException(`Duplicate variant field "${label}".`);
      }
      seenKeys.add(normalizedKey);

      const presets = Array.from(
        new Set(
          (item.presets ?? []).map((p) => p.trim()).filter(Boolean)
        )
      );

      result.push({
        key,
        label,
        presets,
        allowCustom: Boolean(item.allowCustom),
      });
    }

    return result;
  }

  private sanitizeSpecAttributes(input: SpecAttributeDto[]): SpecAttributeDto[] {
    const seenKeys = new Set<string>();
    const result: SpecAttributeDto[] = [];

    for (const item of input) {
      const label = item.label.trim();
      const key = item.key.trim() || this.toCamelKey(label);
      if (!label || !key) continue;

      const normalizedKey = key.toLowerCase();
      if (seenKeys.has(normalizedKey)) {
        throw new BadRequestException(
          `Duplicate specification field "${label}".`
        );
      }
      seenKeys.add(normalizedKey);

      const cleanOptions =
        item.type === "select"
          ? Array.from(
              new Set((item.options ?? []).map((o) => o.trim()).filter(Boolean))
            )
          : undefined;

      if (item.type === "select" && (!cleanOptions || cleanOptions.length === 0)) {
        throw new BadRequestException(
          `Add at least one option for select field "${label}".`
        );
      }

      result.push({
        key,
        label,
        type: item.type,
        placeholder: item.placeholder?.trim() || undefined,
        options: cleanOptions,
      });
    }

    return result;
  }

  private toCamelKey(label: string): string {
    const parts = label
      .replace(/[^a-zA-Z0-9\s]/g, " ")
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (parts.length === 0) return "field";
    return parts
      .map((word, idx) =>
        idx === 0
          ? word.toLowerCase()
          : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
      )
      .join("");
  }

  private parseVariantAttributes(value: Prisma.JsonValue): VariantAttributeDto[] {
    return Array.isArray(value)
      ? (value as unknown as VariantAttributeDto[])
      : [];
  }

  private parseSpecAttributes(value: Prisma.JsonValue): SpecAttributeDto[] {
    return Array.isArray(value) ? (value as unknown as SpecAttributeDto[]) : [];
  }

  private toSafeCategory(row: CategoryWithMeta): SafeCategory {
    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      imageUrl: row.imageUrl,
      colorKey: row.colorKey,
      parentId: row.parentId,
      parent: row.parent,
      childrenCount: row._count.children,
      variantAttributes: this.parseVariantAttributes(row.variantAttributes),
      specAttributes: this.parseSpecAttributes(row.specAttributes),
      isActive: row.isActive,
      sortOrder: row.sortOrder,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}
