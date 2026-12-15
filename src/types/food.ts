export interface Food {
  id: string;
  name: string;
  description?: string;
  price: number;
  categoryId: string;
  imageUrl?: string;
  available: boolean;
  sortOrder?: number;
}
