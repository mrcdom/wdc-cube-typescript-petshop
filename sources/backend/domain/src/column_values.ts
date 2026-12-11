/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The values of the enumerated columns, as the mappings of both backends read them (`addEnm(name, values, column)`:
 * a stored text that is none of them reads as absent; the first is the projection's sentinel).
 */

export const PET_SIZES = ['S', 'M', 'L', 'XL'] as const;
export const PET_SEXES = ['M', 'F'] as const;
export const VISIT_STATUS_VALUES = ['scheduled', 'confirmed', 'in_progress', 'ready', 'picked_up', 'cancelled'] as const;
export const SALE_STATUSES = ['draft', 'paid', 'cancelled'] as const;
export const SALE_ITEM_KINDS = ['product', 'service'] as const;
export const PAYMENT_METHOD_VALUES = ['cash', 'pix', 'debit', 'credit', 'on_account'] as const;
export const CASH_MOVEMENT_KINDS = ['withdrawal', 'top_up'] as const;
export const CATEGORY_RELATION_KINDS = ['is_a', 'compatible_with'] as const;
export const PURCHASE_ORDER_STATUSES = ['draft', 'sent', 'received'] as const;
export const CAMPAIGN_STATUS_VALUES = ['draft', 'scheduled', 'sent'] as const;
export const CUSTOMER_SITUATION_VALUES = ['active', 'inactive', 'debtor'] as const;
export const STOCK_MOVEMENT_KINDS = ['in', 'out', 'adjustment'] as const;
export const USER_PROFILES = ['manager', 'receptionist', 'veterinarian', 'groomer', 'cashier'] as const;
