export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type TransactionStatus =
  "PENDING" | "CONFIRMED" | "CANCELLED" | "REJECTED";

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          deletion_requested_at: string | null;
          display_name: string;
          id: string;
          phone: string | null;
          updated_at: string;
        };
        Insert: {
          avatar_url?: string | null;
          display_name: string;
          id: string;
          phone?: string | null;
        };
        Update: {
          avatar_url?: string | null;
          deletion_requested_at?: string | null;
          display_name?: string;
          phone?: string | null;
        };
        Relationships: [];
      };
      transactions: {
        Row: {
          amount_minor: number;
          confirmed_at: string | null;
          confirmed_by: string | null;
          created_at: string;
          created_by: string;
          currency: string;
          from_user_id: string;
          id: string;
          ledger_id: string;
          note: string | null;
          occurred_at: string;
          reversal_of_id: string | null;
          status: TransactionStatus;
          to_user_id: string;
          updated_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      transaction_delete_requests: {
        Row: {
          approved_by: string | null;
          created_at: string;
          id: string;
          ledger_id: string;
          requested_by: string;
          status: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
          transaction_id: string;
          updated_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
    };
    Views: {
      ledger_overview: {
        Row: {
          balance_for_user_a: number;
          counterparty_display_name: string;
          counterparty_id: string;
          currency: string;
          last_transaction_at: string | null;
          ledger_id: string;
          pending_count: number;
          user_a_id: string;
          user_b_id: string;
        };
        Relationships: [];
      };
    };
    Functions: {
      accept_invite: {
        Args: { invite_token: string };
        Returns: string;
      };
      cancel_transaction: {
        Args: { p_transaction_id: string };
        Returns: string;
      };
      confirm_transaction: {
        Args: { p_transaction_id: string };
        Returns: string;
      };
      create_invite: {
        Args: { p_label?: string | null };
        Returns: { invite_id: string; token: string; expires_at: string }[];
      };
      create_transaction: {
        Args: {
          p_amount_minor: number;
          p_direction: "GAVE" | "RECEIVED";
          p_idempotency_key: string;
          p_ledger_id: string;
          p_note?: string | null;
          p_occurred_at?: string | null;
        };
        Returns: string;
      };
      get_ledger_detail: {
        Args: { p_ledger_id: string };
        Returns: {
          balance_for_user_a: number;
          counterparty_display_name: string;
          counterparty_id: string;
          currency: string;
          ledger_id: string;
          user_a_id: string;
          user_b_id: string;
        }[];
      };
      reject_transaction: {
        Args: { p_transaction_id: string };
        Returns: string;
      };
      request_account_deletion: {
        Args: never;
        Returns: void;
      };
      approve_transaction_delete: {
        Args: { p_transaction_id: string };
        Returns: string;
      };
      reject_transaction_delete: {
        Args: { p_transaction_id: string };
        Returns: string;
      };
      request_transaction_delete: {
        Args: { p_transaction_id: string };
        Returns: string;
      };
      reverse_transaction: {
        Args: {
          p_idempotency_key: string;
          p_note?: string | null;
          p_transaction_id: string;
        };
        Returns: string;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
