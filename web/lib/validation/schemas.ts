/**
 * Zod validation schemas for runtime-safe validation.
 * These mirror the TypeScript types from the math library but add runtime checks.
 * Material types are now dynamic and validated at runtime against the materials collection.
 */

import { z } from 'zod';

// Material type is now a dynamic string (no hardcoded enum)
export const MaterialTypeSchema = z.string().min(1, 'Malzeme tipi gerekli');

// Transaction type enum
export const TransactionTypeSchema = z.enum(['ALINAN', 'VERILEN', 'GELEN', 'KESILEN']);

// Pantone metadata schema
export const PantoneMetadataSchema = z.object({
  pantoneCode: z.string().min(1, 'Pantone kodu gerekli'),
  name: z.string().optional(),
  colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Geçerli hex renk kodu girin').optional(),
});

// Create Pantone form schema
export const CreatePantoneSchema = z.object({
  pantoneCode: z.string().min(1, 'Pantone kodu gerekli'),
  name: z.string().optional(),
  colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Geçerli hex renk kodu girin').optional(),
  enabledMaterials: z.array(z.string().min(1)).min(1, 'En az bir malzeme seçmelisiniz'),
  image: z.string().optional(), // base64 encoded image
});

// Transaction schema
export const TransactionSchema = z.object({
  id: z.string(),
  fabricId: z.string(),
  materialType: MaterialTypeSchema,
  type: TransactionTypeSchema,
  kg: z.number().positive('Miktar 0\'dan büyük olmalı'),
  date: z.date(),
  isDeleted: z.boolean().optional(),
});

// Create transaction form schema
export const CreateTransactionSchema = z.object({
  fabricId: z.string(),
  materialType: MaterialTypeSchema,
  type: TransactionTypeSchema,
  kg: z.number().positive('Miktar 0\'dan büyük olmalı'),
  date: z.date(),
});

// Product component schema (now uses materialId)
export const ProductComponentSchema = z.object({
  materialId: z.string().min(1, 'Malzeme tipi gerekli'),
  gramsPerPiece: z.number().positive('Gram/adet 0\'dan büyük olmalı'),
  wastePct: z.number().min(0, 'Fire oranı 0\'dan küçük olamaz').max(49, 'Fire oranı 50\'den küçük olmalı'),
});

// Product schema
export const ProductSchema = z.object({
  id: z.string(),
  name: z.string().min(1, 'Ürün adı gerekli'),
  components: z.array(ProductComponentSchema).min(1, 'En az bir bileşen gerekli'),
});

// Create product form schema
export const CreateProductSchema = z.object({
  name: z.string().min(1, 'Ürün adı gerekli'),
  components: z.array(ProductComponentSchema).min(1, 'En az bir bileşen gerekli'),
});

// Update transaction schema
export const UpdateTransactionSchema = z.object({
  id: z.string(),
  kg: z.number().positive('Miktar 0\'dan büyük olmalı'),
  date: z.date(),
});

// Search/filter schema
export const SearchPantoneSchema = z.object({
  query: z.string(),
  materialType: MaterialTypeSchema.optional(),
});

// Export types inferred from schemas
export type MaterialType = z.infer<typeof MaterialTypeSchema>;
export type TransactionType = z.infer<typeof TransactionTypeSchema>;
export type PantoneMetadata = z.infer<typeof PantoneMetadataSchema>;
export type CreatePantoneInput = z.infer<typeof CreatePantoneSchema>;
export type TransactionInput = z.infer<typeof CreateTransactionSchema>;
export type ProductInput = z.infer<typeof CreateProductSchema>;
export type UpdateTransactionInput = z.infer<typeof UpdateTransactionSchema>;
