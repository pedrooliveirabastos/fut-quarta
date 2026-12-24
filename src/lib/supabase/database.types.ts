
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
            "athletes": {
                  Row: {
                    "created_at": string,"group_id": string,"id": string,"name": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"group_id": string,"id"?: string,"name": string,"user_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"group_id"?: string,"id"?: string,"name"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "athletes_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "athletes_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"game_events": {
                  Row: {
                    "assist_id": string | null,"at_ms": number,"athlete_id": string | null,"created_at": string,"game_id": string,"id": number,"kind": string,"team_no": number
                  }
                  ComputedFields: never
                  Insert: {
                    "assist_id"?: string | null,"at_ms"?: number,"athlete_id"?: string | null,"created_at"?: string,"game_id": string,"id"?: never,"kind": string,"team_no": number
                  }
                  Update: {
                    "assist_id"?: string | null,"at_ms"?: number,"athlete_id"?: string | null,"created_at"?: string,"game_id"?: string,"id"?: never,"kind"?: string,"team_no"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "game_events_assist_id_fkey"
      columns: ["assist_id"]
isOneToOne: false
      referencedRelation: "athletes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "game_events_athlete_id_fkey"
      columns: ["athlete_id"]
isOneToOne: false
      referencedRelation: "athletes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "game_events_game_id_fkey"
      columns: ["game_id"]
isOneToOne: false
      referencedRelation: "games"
      referencedColumns: ["id"]
    }
                  ]
                },"game_players": {
                  Row: {
                    "athlete_id": string,"game_id": string,"is_goalkeeper": boolean,"is_out": boolean,"team_no": number
                  }
                  ComputedFields: never
                  Insert: {
                    "athlete_id": string,"game_id": string,"is_goalkeeper"?: boolean,"is_out"?: boolean,"team_no": number
                  }
                  Update: {
                    "athlete_id"?: string,"game_id"?: string,"is_goalkeeper"?: boolean,"is_out"?: boolean,"team_no"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "game_players_athlete_id_fkey"
      columns: ["athlete_id"]
isOneToOne: false
      referencedRelation: "athletes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "game_players_game_id_fkey"
      columns: ["game_id"]
isOneToOne: false
      referencedRelation: "games"
      referencedColumns: ["id"]
    }
                  ]
                },"games": {
                  Row: {
                    "created_at": string,"duration_s": number,"elapsed_ms": number,"ended_at": string | null,"goal_limit": number,"id": string,"number": number,"pelada_id": string,"running_since": string | null,"stays": number | null,"team_a": number,"team_b": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"duration_s": number,"elapsed_ms"?: number,"ended_at"?: string | null,"goal_limit": number,"id"?: string,"number": number,"pelada_id": string,"running_since"?: string | null,"stays"?: number | null,"team_a": number,"team_b": number
                  }
                  Update: {
                    "created_at"?: string,"duration_s"?: number,"elapsed_ms"?: number,"ended_at"?: string | null,"goal_limit"?: number,"id"?: string,"number"?: number,"pelada_id"?: string,"running_since"?: string | null,"stays"?: number | null,"team_a"?: number,"team_b"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "games_pelada_id_fkey"
      columns: ["pelada_id"]
isOneToOne: false
      referencedRelation: "peladas"
      referencedColumns: ["id"]
    }
                  ]
                },"group_members": {
                  Row: {
                    "group_id": string,"joined_at": string,"role": Database["public"]['Enums']["group_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "group_id": string,"joined_at"?: string,"role"?: Database["public"]['Enums']["group_role"],"user_id": string
                  }
                  Update: {
                    "group_id"?: string,"joined_at"?: string,"role"?: Database["public"]['Enums']["group_role"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "group_members_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "group_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"group_rules": {
                  Row: {
                    "duration_min": number,"first_duration_min": number | null,"goalkeeper_mode": string,"first_goal_limit": number,"goal_limit": number,"group_id": string,"tie_rule": string
                  }
                  ComputedFields: never
                  Insert: {
                    "duration_min"?: number,"first_duration_min"?: number | null,"goalkeeper_mode"?: string,"first_goal_limit"?: number,"goal_limit"?: number,"group_id": string,"tie_rule"?: string
                  }
                  Update: {
                    "duration_min"?: number,"first_duration_min"?: number | null,"goalkeeper_mode"?: string,"first_goal_limit"?: number,"goal_limit"?: number,"group_id"?: string,"tie_rule"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "group_rules_group_id_fkey"
      columns: ["group_id"]
isOneToOne: true
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"groups": {
                  Row: {
                    "created_at": string,"id": string,"is_default": boolean,"name": string,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"is_default"?: boolean,"name": string,"slug": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_default"?: boolean,"name"?: string,"slug"?: string
                  }
                  Relationships: [
                    
                  ]
                },"match_players": {
                  Row: {
                    "added_at": string,"match_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "added_at"?: string,"match_id": string,"user_id": string
                  }
                  Update: {
                    "added_at"?: string,"match_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "match_players_match_id_fkey"
      columns: ["match_id"]
isOneToOne: false
      referencedRelation: "matches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "match_players_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"matches": {
                  Row: {
                    "created_at": string,"created_by": string | null,"group_id": string,"id": string,"location": string | null,"notes": string | null,"played_at": string,"status": Database["public"]['Enums']["match_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"group_id": string,"id"?: string,"location"?: string | null,"notes"?: string | null,"played_at": string,"status"?: Database["public"]['Enums']["match_status"],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"group_id"?: string,"id"?: string,"location"?: string | null,"notes"?: string | null,"played_at"?: string,"status"?: Database["public"]['Enums']["match_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "matches_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "matches_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications_sent": {
                  Row: {
                    "deadline": string,"kind": string,"pelada_id": string,"sent_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "deadline": string,"kind": string,"pelada_id": string,"sent_at"?: string,"user_id": string
                  }
                  Update: {
                    "deadline"?: string,"kind"?: string,"pelada_id"?: string,"sent_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_sent_pelada_id_fkey"
      columns: ["pelada_id"]
isOneToOne: false
      referencedRelation: "peladas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_sent_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"pelada_players": {
                  Row: {
                    "added_at": string,"athlete_id": string,"gk_slot": number | null,"is_goalkeeper": boolean,"pelada_id": string,"team_no": number | null,"tier": number | null,"tier_order": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "added_at"?: string,"athlete_id": string,"gk_slot"?: number | null,"is_goalkeeper"?: boolean,"pelada_id": string,"team_no"?: number | null,"tier"?: number | null,"tier_order"?: number | null
                  }
                  Update: {
                    "added_at"?: string,"athlete_id"?: string,"gk_slot"?: number | null,"is_goalkeeper"?: boolean,"pelada_id"?: string,"team_no"?: number | null,"tier"?: number | null,"tier_order"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "pelada_players_athlete_id_fkey"
      columns: ["athlete_id"]
isOneToOne: false
      referencedRelation: "athletes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pelada_players_pelada_id_fkey"
      columns: ["pelada_id"]
isOneToOne: false
      referencedRelation: "peladas"
      referencedColumns: ["id"]
    }
                  ]
                },"peladas": {
                  Row: {
                    "created_at": string,"created_by": string | null,"day": string,"duration_min": number,"first_duration_min": number | null,"goalkeeper_mode": string,"first_goal_limit": number,"goal_limit": number,"group_id": string,"id": string,"status": Database["public"]['Enums']["pelada_status"],"team_colors": Json,"team_count": number,"tie_rule": string,"updated_at": string,"voting_closes_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"day": string,"duration_min"?: number,"first_duration_min"?: number | null,"goalkeeper_mode"?: string,"first_goal_limit"?: number,"goal_limit"?: number,"group_id": string,"id"?: string,"status"?: Database["public"]['Enums']["pelada_status"],"team_colors"?: Json,"team_count"?: number,"tie_rule"?: string,"updated_at"?: string,"voting_closes_at"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"day"?: string,"duration_min"?: number,"first_duration_min"?: number | null,"goalkeeper_mode"?: string,"first_goal_limit"?: number,"goal_limit"?: number,"group_id"?: string,"id"?: string,"status"?: Database["public"]['Enums']["pelada_status"],"team_colors"?: Json,"team_count"?: number,"tie_rule"?: string,"updated_at"?: string,"voting_closes_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "peladas_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "peladas_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"player_stats": {
                  Row: {
                    "assists": number,"goals": number,"match_id": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assists"?: number,"goals"?: number,"match_id": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "assists"?: number,"goals"?: number,"match_id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "player_stats_match_id_user_id_fkey"
      columns: ["match_id","user_id"]
isOneToOne: true
      referencedRelation: "match_players"
      referencedColumns: ["match_id","user_id"]
    }
                  ]
                },"profile_phones": {
                  Row: {
                    "phone": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "phone": string,"user_id": string
                  }
                  Update: {
                    "phone"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profile_phones_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "activated_at": string | null,"avatar_url": string | null,"created_at": string,"display_name": string,"id": string,"nickname": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activated_at"?: string | null,"avatar_url"?: string | null,"created_at"?: string,"display_name": string,"id"?: string,"nickname": string,"updated_at"?: string
                  }
                  Update: {
                    "activated_at"?: string | null,"avatar_url"?: string | null,"created_at"?: string,"display_name"?: string,"id"?: string,"nickname"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"push_subscriptions": {
                  Row: {
                    "auth": string,"created_at": string,"endpoint": string,"p256dh": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auth": string,"created_at"?: string,"endpoint": string,"p256dh": string,"user_id": string
                  }
                  Update: {
                    "auth"?: string,"created_at"?: string,"endpoint"?: string,"p256dh"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "push_subscriptions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"votes": {
                  Row: {
                    "athlete_id": string,"category": string,"created_at": string,"pelada_id": string,"voter_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "athlete_id": string,"category": string,"created_at"?: string,"pelada_id": string,"voter_id": string
                  }
                  Update: {
                    "athlete_id"?: string,"category"?: string,"created_at"?: string,"pelada_id"?: string,"voter_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "votes_athlete_id_fkey"
      columns: ["athlete_id"]
isOneToOne: false
      referencedRelation: "athletes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "votes_pelada_id_fkey"
      columns: ["pelada_id"]
isOneToOne: false
      referencedRelation: "peladas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "votes_voter_id_fkey"
      columns: ["voter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "group_player_totals": {
                  Row: {
                    "assists": number | null,"goals": number | null,"group_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "matches_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "add_game_minute":
{ Args: { "p_game_id": string }; Returns: undefined
                           },
"swap_sides":
{ Args: { "p_game_id": string }; Returns: undefined
                           },
"set_tiers":
{ Args: { "p_pelada_id": string,"p_tiers": Json }; Returns: undefined
                           },
"athlete_days":
{ Args: { "p_from"?: string,"p_group_id": string,"p_pelada_id"?: string,"p_to"?: string }; Returns: {
              "athlete_id": string,"days": number,"eligible_days": number
            }[]
                           },
"athlete_stats":
{ Args: { "p_from"?: string,"p_group_id": string,"p_pelada_id"?: string,"p_to"?: string }; Returns: {
              "assists": number,"athlete_id": string,"clean_sheets": number,"days": number,"draws": number,"field_assists": number,"field_games": number,"field_goals": number,"games": number,"gk_assists": number,"gk_draws": number,"gk_games": number,"gk_goals": number,"gk_losses": number,"gk_wins": number,"goals": number,"losses": number,"name": string,"penalty_saves": number,"user_id": string,"wins": number
            }[]
                           },
"awards":
{ Args: { "p_from"?: string,"p_group_id": string,"p_pelada_id"?: string,"p_to"?: string }; Returns: {
              "athlete_id": string,"award": string,"pelada_id": string
            }[]
                           },
"claim_day_start":
{ Args: { "p_pelada_id": string }; Returns: {
              "auth": string,"day": string,"endpoint": string,"p256dh": string,"pelada_id": string
            }[]
                           },
"claim_notifications":
{ Args: { "p_pelada_id"?: string }; Returns: {
              "assists": number,"auth": string,"day": string,"endpoint": string,"games": number,"goals": number,"kind": string,"p256dh": string,"pelada_id": string,"voted_bagre": boolean,"voted_mvp": boolean,"wins": number
            }[]
                           },
"close_pelada":
{ Args: { "p_pelada_id": string }; Returns: undefined
                           },
"voting_progress":
{ Args: { "p_pelada_id": string }; Returns: {
              "total": number,"voted": number
            }[]
                           },
"create_group":
{ Args: { "p_name": string }; Returns: string
                           },
"create_player":
{ Args: { "p_group_id": string,"p_name": string,"p_nickname": string }; Returns: string
                           },
"create_player_invite":
{ Args: { "p_user_id": string }; Returns: string
                           },
"delete_push_subscription":
{ Args: { "p_endpoint": string }; Returns: undefined
                           },
"display_name_taken":
{ Args: { "p_name": string }; Returns: boolean
                           },
"fill_goalkeeper_slots":
{ Args: { "p_pelada_id": string }; Returns: undefined
                           },
"set_goalkeeper_slot":
{ Args: { "p_athlete_id": string,"p_pelada_id": string,"p_slot": number }; Returns: undefined
                           },
"end_game":
{ Args: { "p_game_id": string }; Returns: undefined
                           },
"invited_players":
{ Args: { "p_ids": (string)[] }; Returns: string[]
                           },
"is_system_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"system_admins_among":
{ Args: { "p_ids": (string)[] }; Returns: string[]
                           },
"login_email":
{ Args: { "p_name": string }; Returns: string
                           },
"player_invite_info":
{ Args: { "p_token": string }; Returns: {
              "display_name": string,"nickname": string,"user_id": string
            }[]
                           },
"revoke_player_invite":
{ Args: { "p_user_id": string }; Returns: undefined
                           },
"save_push_subscription":
{ Args: { "p_auth": string,"p_endpoint": string,"p_p256dh": string }; Returns: undefined
                           },
"start_game":
{ Args: { "p_pelada_id": string,"p_team_a": number,"p_team_b": number }; Returns: string
                           },
"substitute":
{ Args: { "p_game_id": string,"p_in": string,"p_out": string }; Returns: undefined
                           },
"toggle_timer":
{ Args: { "p_game_id": string }; Returns: undefined
                           },
"update_player":
{ Args: { "p_name": string,"p_nickname": string,"p_user_id": string }; Returns: undefined
                           },
"users_to_add":
{ Args: { "p_group_id": string,"p_limit"?: number,"p_search"?: string }; Returns: {
              "display_name": string,"nickname": string,"user_id": string
            }[]
                           }
          }
          Enums: {
            "group_role": "admin"|"player","match_status": "open"|"closed","pelada_status": "open"|"closed"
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
            "group_role": ["admin", "player"],"match_status": ["open", "closed"],"pelada_status": ["open", "closed"]
          }
        }
} as const
