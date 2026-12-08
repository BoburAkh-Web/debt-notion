export type Customer = {
  id: number;
  full_name: string;
  phone: string;
  created_at: number;
};

export type Debt = {
  id: number;
  customer_id: number;
  description: string;
  amount: number;
  due_date: number;
  created_at: number;
};

export type Payment = {
  id: number;
  customer_id: number;
  amount: number;
  created_at: number;
};
