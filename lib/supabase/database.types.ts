type Table<Row> = {
  Row: Row;
  Insert: Partial<Row>;
  Update: Partial<Row>;
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      profiles: Table<{
        id: string;
        full_name: string;
        email: string | null;
        role: string;
        phone: string | null;
        created_at: string;
      }>;
      staff_profiles: Table<{
        id: string;
        staff_number: string;
        full_name: string;
        email: string | null;
        phone_number: string | null;
        address: string | null;
        role: string;
        is_active: boolean;
        created_at: string;
      }>;
      menu_items: Table<{
        id: string;
        name: string;
        description: string | null;
        price: number;
        category: string | null;
        is_available: boolean;
        status: string;
        regular_price: number | null;
        is_on_sale: boolean;
        promotion_type: string | null;
        promotion_note: string | null;
        promotion_start_date: string | null;
        promotion_end_date: string | null;
        created_at: string;
        updated_at: string;
      }>;
      menu_item_price_requests: Table<{
        id: string;
        menu_item_id: string;
        requested_by: string;
        old_price: number;
        requested_price: number;
        status: string;
        reviewed_by: string | null;
        reviewed_at: string | null;
        created_at: string;
        is_sale: boolean;
        original_price: number | null;
        promotion_type: string | null;
        promotion_note: string | null;
        promotion_start_date: string | null;
        promotion_end_date: string | null;
      }>;
      customer_orders: Table<{
        id: string;
        order_number: string;
        customer_name: string;
        fulfillment_method: string;
        status: string;
        subtotal: number;
        delivery_fee: number | null;
        total_amount: number | null;
        payment_status: string;
        payment_method: string | null;
        created_at: string;
      }>;
      customer_order_items: Table<{
        id: string;
        order_id: string;
        menu_item_id: string;
        item_name: string;
        quantity: number;
        unit_price: number;
        line_total: number;
        created_at: string;
      }>;
      customer_bookings: Table<{
        id: string;
        booking_reference: string;
        customer_id: string;
        customer_name: string;
        customer_phone: string;
        customer_email: string;
        event_type: string;
        event_date: string;
        start_time: string;
        end_time: string;
        guest_count: number;
        venue: string;
        description: string;
        status: string;
        created_at: string;
      }>;
    };
    Views: Record<string, never>;
    Functions: {
      review_menu_item_price_request: {
        Args: {
          p_request_id: string;
          p_decision: string;
          p_reviewed_by: string;
        };
        Returns: undefined;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
