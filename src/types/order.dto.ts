import { z } from 'zod';

export const CreateOrderSchema = z.object({
  restaurant_lat: z.number().min(-90).max(90),
  restaurant_lng: z.number().min(-180).max(180),
  delivery_lat: z.number().min(-90).max(90),
  delivery_lng: z.number().min(-180).max(180)
});

export type CreateOrderInput = z.infer<typeof CreateOrderSchema>;