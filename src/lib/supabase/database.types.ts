
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "activity_log": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"id": number,"metadata": NonNullable<Json>,"workspace_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"id"?: never,"metadata"?: NonNullable<Json>,"workspace_id"?: string | null
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"id"?: never,"metadata"?: NonNullable<Json>,"workspace_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "activity_log_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"attachments": {
                  Row: {
                    "created_at": string,"email_id": string,"extracted": NonNullable<Json>,"extracted_text": string | null,"extraction_error": string | null,"file_name": string,"id": string,"kind": string,"mime_type": string,"size_bytes": number,"storage_path": string | null,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email_id": string,"extracted"?: NonNullable<Json>,"extracted_text"?: string | null,"extraction_error"?: string | null,"file_name": string,"id"?: string,"kind"?: string,"mime_type": string,"size_bytes": number,"storage_path"?: string | null,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"email_id"?: string,"extracted"?: NonNullable<Json>,"extracted_text"?: string | null,"extraction_error"?: string | null,"file_name"?: string,"id"?: string,"kind"?: string,"mime_type"?: string,"size_bytes"?: number,"storage_path"?: string | null,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "attachments_workspace_id_email_id_fkey"
      columns: ["workspace_id","email_id"]
isOneToOne: false
      referencedRelation: "emails"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"categories": {
                  Row: {
                    "color": string,"created_at": string,"description": string,"id": string,"is_archived": boolean,"key": string,"keywords": (string)[],"name": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "color"?: string,"created_at"?: string,"description"?: string,"id"?: string,"is_archived"?: boolean,"key": string,"keywords"?: (string)[],"name": string,"workspace_id": string
                  }
                  Update: {
                    "color"?: string,"created_at"?: string,"description"?: string,"id"?: string,"is_archived"?: boolean,"key"?: string,"keywords"?: (string)[],"name"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "categories_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"departments": {
                  Row: {
                    "created_at": string,"description": string,"id": string,"name": string,"notify_email": string | null,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description"?: string,"id"?: string,"name": string,"notify_email"?: string | null,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"description"?: string,"id"?: string,"name"?: string,"notify_email"?: string | null,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "departments_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"destinations": {
                  Row: {
                    "created_at": string,"id": string,"is_active": boolean,"kind": Database["public"]['Enums']["destination_kind"],"last_error": string | null,"last_success_at": string | null,"name": string,"secret_ciphertext": string | null,"url_ciphertext": string,"url_hint": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"is_active"?: boolean,"kind": Database["public"]['Enums']["destination_kind"],"last_error"?: string | null,"last_success_at"?: string | null,"name": string,"secret_ciphertext"?: string | null,"url_ciphertext": string,"url_hint": string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_active"?: boolean,"kind"?: Database["public"]['Enums']["destination_kind"],"last_error"?: string | null,"last_success_at"?: string | null,"name"?: string,"secret_ciphertext"?: string | null,"url_ciphertext"?: string,"url_hint"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "destinations_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"emails": {
                  Row: {
                    "assigned_to": string | null,"body_text": string,"category_id": string | null,"classification_source": Database["public"]['Enums']["classification_source"] | null,"confidence": number | null,"created_at": string,"department_id": string | null,"extracted": NonNullable<Json>,"from_address": string,"from_name": string,"id": string,"mailbox_id": string,"message_id": string,"received_at": string,"sentiment": Database["public"]['Enums']["sentiment"] | null,"status": Database["public"]['Enums']["email_status"],"subject": string,"summary": string | null,"tags": (string)[],"thread_key": string | null,"to_addresses": (string)[],"updated_at": string,"urgency": Database["public"]['Enums']["urgency"] | null,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_to"?: string | null,"body_text"?: string,"category_id"?: string | null,"classification_source"?: Database["public"]['Enums']["classification_source"] | null,"confidence"?: number | null,"created_at"?: string,"department_id"?: string | null,"extracted"?: NonNullable<Json>,"from_address": string,"from_name"?: string,"id"?: string,"mailbox_id": string,"message_id": string,"received_at"?: string,"sentiment"?: Database["public"]['Enums']["sentiment"] | null,"status"?: Database["public"]['Enums']["email_status"],"subject"?: string,"summary"?: string | null,"tags"?: (string)[],"thread_key"?: string | null,"to_addresses"?: (string)[],"updated_at"?: string,"urgency"?: Database["public"]['Enums']["urgency"] | null,"workspace_id": string
                  }
                  Update: {
                    "assigned_to"?: string | null,"body_text"?: string,"category_id"?: string | null,"classification_source"?: Database["public"]['Enums']["classification_source"] | null,"confidence"?: number | null,"created_at"?: string,"department_id"?: string | null,"extracted"?: NonNullable<Json>,"from_address"?: string,"from_name"?: string,"id"?: string,"mailbox_id"?: string,"message_id"?: string,"received_at"?: string,"sentiment"?: Database["public"]['Enums']["sentiment"] | null,"status"?: Database["public"]['Enums']["email_status"],"subject"?: string,"summary"?: string | null,"tags"?: (string)[],"thread_key"?: string | null,"to_addresses"?: (string)[],"updated_at"?: string,"urgency"?: Database["public"]['Enums']["urgency"] | null,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "emails_assigned_to_fkey"
      columns: ["assigned_to"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "emails_workspace_id_category_id_fkey"
      columns: ["workspace_id","category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "emails_workspace_id_department_id_fkey"
      columns: ["workspace_id","department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "emails_workspace_id_mailbox_id_fkey"
      columns: ["workspace_id","mailbox_id"]
isOneToOne: false
      referencedRelation: "mailboxes"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"execution_steps": {
                  Row: {
                    "attempt": number,"created_at": string,"detail": NonNullable<Json>,"duration_ms": number,"execution_id": string,"id": number,"kind": string,"message": string,"name": string,"status": Database["public"]['Enums']["step_status"],"step_key": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempt": number,"created_at"?: string,"detail"?: NonNullable<Json>,"duration_ms"?: number,"execution_id": string,"id"?: never,"kind": string,"message"?: string,"name": string,"status": Database["public"]['Enums']["step_status"],"step_key": string,"workspace_id": string
                  }
                  Update: {
                    "attempt"?: number,"created_at"?: string,"detail"?: NonNullable<Json>,"duration_ms"?: number,"execution_id"?: string,"id"?: never,"kind"?: string,"message"?: string,"name"?: string,"status"?: Database["public"]['Enums']["step_status"],"step_key"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "execution_steps_execution_id_fkey"
      columns: ["execution_id"]
isOneToOne: false
      referencedRelation: "executions"
      referencedColumns: ["id"]
    }
                  ]
                },"executions": {
                  Row: {
                    "attempts": number,"created_at": string,"duration_ms": number | null,"email_id": string | null,"error": string | null,"finished_at": string | null,"id": string,"idempotency_key": string,"locked_at": string | null,"max_attempts": number,"next_attempt_at": string,"started_at": string | null,"status": Database["public"]['Enums']["execution_status"],"trigger": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"created_at"?: string,"duration_ms"?: number | null,"email_id"?: string | null,"error"?: string | null,"finished_at"?: string | null,"id"?: string,"idempotency_key": string,"locked_at"?: string | null,"max_attempts"?: number,"next_attempt_at"?: string,"started_at"?: string | null,"status"?: Database["public"]['Enums']["execution_status"],"trigger": string,"workspace_id": string
                  }
                  Update: {
                    "attempts"?: number,"created_at"?: string,"duration_ms"?: number | null,"email_id"?: string | null,"error"?: string | null,"finished_at"?: string | null,"id"?: string,"idempotency_key"?: string,"locked_at"?: string | null,"max_attempts"?: number,"next_attempt_at"?: string,"started_at"?: string | null,"status"?: Database["public"]['Enums']["execution_status"],"trigger"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "executions_workspace_id_email_id_fkey"
      columns: ["workspace_id","email_id"]
isOneToOne: false
      referencedRelation: "emails"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "executions_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"invitations": {
                  Row: {
                    "accepted_at": string | null,"created_at": string,"email": string,"expires_at": string,"id": string,"invited_by": string | null,"role": Database["public"]['Enums']["member_role"],"token": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"created_at"?: string,"email": string,"expires_at"?: string,"id"?: string,"invited_by"?: string | null,"role"?: Database["public"]['Enums']["member_role"],"token"?: string,"workspace_id": string
                  }
                  Update: {
                    "accepted_at"?: string | null,"created_at"?: string,"email"?: string,"expires_at"?: string,"id"?: string,"invited_by"?: string | null,"role"?: Database["public"]['Enums']["member_role"],"token"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invitations_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"mailboxes": {
                  Row: {
                    "address": string | null,"created_at": string,"id": string,"inbound_token_hash": string | null,"last_error": string | null,"last_received_at": string | null,"name": string,"oauth_ciphertext": string | null,"provider": Database["public"]['Enums']["mailbox_provider"],"status": Database["public"]['Enums']["mailbox_status"],"sync_cursor": string | null,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"created_at"?: string,"id"?: string,"inbound_token_hash"?: string | null,"last_error"?: string | null,"last_received_at"?: string | null,"name": string,"oauth_ciphertext"?: string | null,"provider"?: Database["public"]['Enums']["mailbox_provider"],"status"?: Database["public"]['Enums']["mailbox_status"],"sync_cursor"?: string | null,"workspace_id": string
                  }
                  Update: {
                    "address"?: string | null,"created_at"?: string,"id"?: string,"inbound_token_hash"?: string | null,"last_error"?: string | null,"last_received_at"?: string | null,"name"?: string,"oauth_ciphertext"?: string | null,"provider"?: Database["public"]['Enums']["mailbox_provider"],"status"?: Database["public"]['Enums']["mailbox_status"],"sync_cursor"?: string | null,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "mailboxes_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"memberships": {
                  Row: {
                    "created_at": string,"role": Database["public"]['Enums']["member_role"],"user_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"role"?: Database["public"]['Enums']["member_role"],"user_id": string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"role"?: Database["public"]['Enums']["member_role"],"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "memberships_user_id_profiles_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "memberships_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"plan_limits": {
                  Row: {
                    "ai_calls_per_month": number | null,"emails_per_month": number | null,"has_auto_send": boolean,"has_outbound_integrations": boolean,"mailboxes": number | null,"plan": Database["public"]['Enums']["plan_tier"],"price_monthly_cents": number,"rules": number | null,"seats": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_calls_per_month"?: number | null,"emails_per_month"?: number | null,"has_auto_send"?: boolean,"has_outbound_integrations"?: boolean,"mailboxes"?: number | null,"plan": Database["public"]['Enums']["plan_tier"],"price_monthly_cents": number,"rules"?: number | null,"seats"?: number | null
                  }
                  Update: {
                    "ai_calls_per_month"?: number | null,"emails_per_month"?: number | null,"has_auto_send"?: boolean,"has_outbound_integrations"?: boolean,"mailboxes"?: number | null,"plan"?: Database["public"]['Enums']["plan_tier"],"price_monthly_cents"?: number,"rules"?: number | null,"seats"?: number | null
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"email": string,"full_name": string,"id": string,"is_platform_admin": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email": string,"full_name"?: string,"id": string,"is_platform_admin"?: boolean
                  }
                  Update: {
                    "created_at"?: string,"email"?: string,"full_name"?: string,"id"?: string,"is_platform_admin"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"reply_drafts": {
                  Row: {
                    "approved_by": string | null,"body": string,"created_at": string,"email_id": string,"error": string | null,"id": string,"rule_id": string | null,"sent_at": string | null,"source": string,"status": Database["public"]['Enums']["draft_status"],"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "approved_by"?: string | null,"body": string,"created_at"?: string,"email_id": string,"error"?: string | null,"id"?: string,"rule_id"?: string | null,"sent_at"?: string | null,"source"?: string,"status"?: Database["public"]['Enums']["draft_status"],"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "approved_by"?: string | null,"body"?: string,"created_at"?: string,"email_id"?: string,"error"?: string | null,"id"?: string,"rule_id"?: string | null,"sent_at"?: string | null,"source"?: string,"status"?: Database["public"]['Enums']["draft_status"],"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reply_drafts_approved_by_fkey"
      columns: ["approved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reply_drafts_rule_id_fkey"
      columns: ["rule_id"]
isOneToOne: false
      referencedRelation: "rules"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reply_drafts_workspace_id_email_id_fkey"
      columns: ["workspace_id","email_id"]
isOneToOne: false
      referencedRelation: "emails"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"rules": {
                  Row: {
                    "actions": NonNullable<Json>,"allow_auto_send": boolean,"conditions": NonNullable<Json>,"created_at": string,"created_by": string | null,"id": string,"is_enabled": boolean,"last_matched_at": string | null,"match": string,"name": string,"priority": number,"run_count": number,"stop_processing": boolean,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actions"?: NonNullable<Json>,"allow_auto_send"?: boolean,"conditions"?: NonNullable<Json>,"created_at"?: string,"created_by"?: string | null,"id"?: string,"is_enabled"?: boolean,"last_matched_at"?: string | null,"match"?: string,"name": string,"priority"?: number,"run_count"?: number,"stop_processing"?: boolean,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "actions"?: NonNullable<Json>,"allow_auto_send"?: boolean,"conditions"?: NonNullable<Json>,"created_at"?: string,"created_by"?: string | null,"id"?: string,"is_enabled"?: boolean,"last_matched_at"?: string | null,"match"?: string,"name"?: string,"priority"?: number,"run_count"?: number,"stop_processing"?: boolean,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "rules_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "rules_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"subscriptions": {
                  Row: {
                    "cancel_at_period_end": boolean,"current_period_end": string | null,"price_id": string | null,"status": string,"stripe_customer_id": string | null,"stripe_subscription_id": string | null,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cancel_at_period_end"?: boolean,"current_period_end"?: string | null,"price_id"?: string | null,"status"?: string,"stripe_customer_id"?: string | null,"stripe_subscription_id"?: string | null,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "cancel_at_period_end"?: boolean,"current_period_end"?: string | null,"price_id"?: string | null,"status"?: string,"stripe_customer_id"?: string | null,"stripe_subscription_id"?: string | null,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "subscriptions_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: true
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"tasks": {
                  Row: {
                    "assigned_to": string | null,"completed_at": string | null,"created_at": string,"department_id": string | null,"due_at": string | null,"email_id": string | null,"id": string,"status": Database["public"]['Enums']["task_status"],"title": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_to"?: string | null,"completed_at"?: string | null,"created_at"?: string,"department_id"?: string | null,"due_at"?: string | null,"email_id"?: string | null,"id"?: string,"status"?: Database["public"]['Enums']["task_status"],"title": string,"workspace_id": string
                  }
                  Update: {
                    "assigned_to"?: string | null,"completed_at"?: string | null,"created_at"?: string,"department_id"?: string | null,"due_at"?: string | null,"email_id"?: string | null,"id"?: string,"status"?: Database["public"]['Enums']["task_status"],"title"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tasks_assigned_to_fkey"
      columns: ["assigned_to"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_workspace_id_department_id_fkey"
      columns: ["workspace_id","department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "tasks_workspace_id_email_id_fkey"
      columns: ["workspace_id","email_id"]
isOneToOne: false
      referencedRelation: "emails"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"usage_counters": {
                  Row: {
                    "ai_calls": number,"ai_input_tokens": number,"ai_output_tokens": number,"emails": number,"period": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_calls"?: number,"ai_input_tokens"?: number,"ai_output_tokens"?: number,"emails"?: number,"period": string,"workspace_id": string
                  }
                  Update: {
                    "ai_calls"?: number,"ai_input_tokens"?: number,"ai_output_tokens"?: number,"emails"?: number,"period"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "usage_counters_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"workspaces": {
                  Row: {
                    "created_at": string,"id": string,"is_demo": boolean,"name": string,"owner_id": string,"plan": Database["public"]['Enums']["plan_tier"],"review_threshold": number,"slug": string,"status": Database["public"]['Enums']["workspace_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"is_demo"?: boolean,"name": string,"owner_id": string,"plan"?: Database["public"]['Enums']["plan_tier"],"review_threshold"?: number,"slug": string,"status"?: Database["public"]['Enums']["workspace_status"],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_demo"?: boolean,"name"?: string,"owner_id"?: string,"plan"?: Database["public"]['Enums']["plan_tier"],"review_threshold"?: number,"slug"?: string,"status"?: Database["public"]['Enums']["workspace_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "workspaces_plan_fkey"
      columns: ["plan"]
isOneToOne: false
      referencedRelation: "plan_limits"
      referencedColumns: ["plan"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "accept_invitation":
{ Args: { "p_token": string }; Returns: string
                           },
"claim_executions":
{ Args: { "p_limit"?: number }; Returns: {
              "attempts": number,
"created_at": string,
"duration_ms": number | null,
"email_id": string | null,
"error": string | null,
"finished_at": string | null,
"id": string,
"idempotency_key": string,
"locked_at": string | null,
"max_attempts": number,
"next_attempt_at": string,
"started_at": string | null,
"status": Database["public"]['Enums']["execution_status"],
"trigger": string,
"workspace_id": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "executions"
        isOneToOne: false
        isSetofReturn: true
      } },
"complete_execution":
{ Args: { "p_error"?: string,"p_execution": string,"p_final"?: boolean,"p_ok": boolean }; Returns: Database["public"]['Enums']["execution_status"]
                           },
"consume_ai_call":
{ Args: { "p_input_tokens"?: number,"p_output_tokens"?: number,"ws": string }; Returns: {
              "allowed": boolean,"cap": number,"used": number
            }[]
                           },
"create_workspace":
{ Args: { "p_name": string,"p_slug": string }; Returns: {
              "created_at": string,
"id": string,
"is_demo": boolean,
"name": string,
"owner_id": string,
"plan": Database["public"]['Enums']["plan_tier"],
"review_threshold": number,
"slug": string,
"status": Database["public"]['Enums']["workspace_status"],
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "workspaces"
        isOneToOne: true
        isSetofReturn: false
      } },
"get_invitation":
{ Args: { "p_token": string }; Returns: {
              "email": string,"expired": boolean,"role": Database["public"]['Enums']["member_role"],"workspace_name": string
            }[]
                           },
"has_workspace_role":
{ Args: { "roles": (Database["public"]['Enums']["member_role"])[],"ws": string }; Returns: boolean
                           },
"ingest_email":
{ Args: { "p_attachments"?: Json,"p_email": Json,"p_mailbox": string }; Returns: Json
                           },
"is_manager":
{ Args: { "ws": string }; Returns: boolean
                           },
"is_platform_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_service_role":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_workspace_member":
{ Args: { "ws": string }; Returns: boolean
                           },
"mailbox_for_token":
{ Args: { "p_token": string }; Returns: string
                           },
"mp_breakdown":
{ Args: { "p_days"?: number,"ws": string }; Returns: Json
                           },
"mp_daily":
{ Args: { "p_days"?: number,"ws": string }; Returns: {
              "automated": number,"day": string,"failed": number,"received": number
            }[]
                           },
"mp_overview":
{ Args: { "p_days"?: number,"ws": string }; Returns: Json
                           },
"record_ai_tokens":
{ Args: { "p_input_tokens": number,"p_output_tokens": number,"ws": string }; Returns: undefined
                           },
"rerun_email":
{ Args: { "p_email": string }; Returns: string
                           },
"retry_execution":
{ Args: { "p_execution": string }; Returns: undefined
                           },
"rotate_inbound_token":
{ Args: { "p_mailbox": string }; Returns: string
                           },
"seed_demo_workspace":
{ Args: { "p_members"?: (string)[],"p_owner": string }; Returns: string
                           },
"seed_workspace_defaults":
{ Args: { "ws": string }; Returns: undefined
                           },
"shares_workspace_with":
{ Args: { "other": string }; Returns: boolean
                           }
          }
          Enums: {
            "classification_source": "ai"|"rules"|"manual","destination_kind": "slack"|"webhook","draft_status": "pending_approval"|"approved"|"sent"|"rejected"|"failed","email_status": "new"|"processing"|"needs_review"|"routed"|"done"|"failed","execution_status": "queued"|"running"|"succeeded"|"failed"|"dead","mailbox_provider": "forwarding"|"gmail"|"outlook","mailbox_status": "active"|"paused"|"needs_attention","member_role": "owner"|"admin"|"member","plan_tier": "free"|"pro"|"business","sentiment": "positive"|"neutral"|"negative","step_status": "ok"|"skipped"|"error","task_status": "open"|"done","urgency": "low"|"normal"|"high","workspace_status": "active"|"suspended"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "classification_source": ["ai", "rules", "manual"],"destination_kind": ["slack", "webhook"],"draft_status": ["pending_approval", "approved", "sent", "rejected", "failed"],"email_status": ["new", "processing", "needs_review", "routed", "done", "failed"],"execution_status": ["queued", "running", "succeeded", "failed", "dead"],"mailbox_provider": ["forwarding", "gmail", "outlook"],"mailbox_status": ["active", "paused", "needs_attention"],"member_role": ["owner", "admin", "member"],"plan_tier": ["free", "pro", "business"],"sentiment": ["positive", "neutral", "negative"],"step_status": ["ok", "skipped", "error"],"task_status": ["open", "done"],"urgency": ["low", "normal", "high"],"workspace_status": ["active", "suspended"]
          }
        }
} as const
