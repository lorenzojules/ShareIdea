export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      account_deletion_requests: {
        Row: {
          requested_at: string
          scheduled_for: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          requested_at?: string
          scheduled_for?: string
          user_id: string
        }
        Update: {
          requested_at?: string
          scheduled_for?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_agent_runs: {
        Row: {
          agent: Database["public"]["Enums"]["ai_agent"]
          approved_by: string | null
          cost_usd_micros: number | null
          created_at: string
          error: string | null
          finished_at: string | null
          id: string
          input_ref: NonNullable<Json>
          input_tokens: number | null
          model: string
          output: Json | null
          output_tokens: number | null
          provider: string
          requested_by: string | null
          requires_approval: boolean
          status: Database["public"]["Enums"]["ai_run_status"]
        }
        ComputedFields: never
        Insert: {
          agent: Database["public"]["Enums"]["ai_agent"]
          approved_by?: string | null
          cost_usd_micros?: number | null
          created_at?: string
          error?: string | null
          finished_at?: string | null
          id?: string
          input_ref?: NonNullable<Json>
          input_tokens?: number | null
          model: string
          output?: Json | null
          output_tokens?: number | null
          provider: string
          requested_by?: string | null
          requires_approval?: boolean
          status?: Database["public"]["Enums"]["ai_run_status"]
        }
        Update: {
          agent?: Database["public"]["Enums"]["ai_agent"]
          approved_by?: string | null
          cost_usd_micros?: number | null
          created_at?: string
          error?: string | null
          finished_at?: string | null
          id?: string
          input_ref?: NonNullable<Json>
          input_tokens?: number | null
          model?: string
          output?: Json | null
          output_tokens?: number | null
          provider?: string
          requested_by?: string | null
          requires_approval?: boolean
          status?: Database["public"]["Enums"]["ai_run_status"]
        }
        Relationships: [
          {
            foreignKeyName: "ai_agent_runs_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_agent_runs_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_recommendations: {
        Row: {
          created_at: string
          dismissed_at: string | null
          explanation: string
          id: string
          kind: string
          recipient_id: string
          run_id: string | null
          score: number | null
          subject_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dismissed_at?: string | null
          explanation: string
          id?: string
          kind: string
          recipient_id: string
          run_id?: string | null
          score?: number | null
          subject_id: string
        }
        Update: {
          created_at?: string
          dismissed_at?: string | null
          explanation?: string
          id?: string
          kind?: string
          recipient_id?: string
          run_id?: string | null
          score?: number | null
          subject_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_recommendations_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_recommendations_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "ai_agent_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: NonNullable<Json>
          id: number
          target_id: string | null
          target_type: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: never
          target_id?: string | null
          target_type: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: never
          target_id?: string | null
          target_type?: string
        }
        Relationships: []
      }
      collaboration_requests: {
        Row: {
          created_at: string
          decided_at: string | null
          expires_at: string
          id: string
          idea_id: string
          message: string
          requester_id: string
          role_id: string | null
          status: Database["public"]["Enums"]["request_status"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decided_at?: string | null
          expires_at?: string
          id?: string
          idea_id: string
          message: string
          requester_id: string
          role_id?: string | null
          status?: Database["public"]["Enums"]["request_status"]
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          expires_at?: string
          id?: string
          idea_id?: string
          message?: string
          requester_id?: string
          role_id?: string | null
          status?: Database["public"]["Enums"]["request_status"]
        }
        Relationships: [
          {
            foreignKeyName: "collaboration_requests_idea_id_fkey"
            columns: ["idea_id"]
            isOneToOne: false
            referencedRelation: "ideas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collaboration_requests_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collaboration_requests_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "idea_roles"
            referencedColumns: ["id"]
          },
        ]
      }
      comments: {
        Row: {
          author_id: string
          body: string
          created_at: string
          hidden_at: string | null
          id: string
          parent_id: string | null
          post_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          hidden_at?: string | null
          id?: string
          parent_id?: string | null
          post_id: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          hidden_at?: string | null
          id?: string
          parent_id?: string | null
          post_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      connections: {
        Row: {
          addressee_id: string
          created_at: string
          id: string
          requester_id: string
          responded_at: string | null
          status: Database["public"]["Enums"]["connection_status"]
        }
        ComputedFields: never
        Insert: {
          addressee_id: string
          created_at?: string
          id?: string
          requester_id: string
          responded_at?: string | null
          status?: Database["public"]["Enums"]["connection_status"]
        }
        Update: {
          addressee_id?: string
          created_at?: string
          id?: string
          requester_id?: string
          responded_at?: string | null
          status?: Database["public"]["Enums"]["connection_status"]
        }
        Relationships: [
          {
            foreignKeyName: "connections_addressee_id_fkey"
            columns: ["addressee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "connections_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_participants: {
        Row: {
          conversation_id: string
          last_read_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          last_read_at?: string | null
          user_id: string
        }
        Update: {
          conversation_id?: string
          last_read_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_participants_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          created_at: string
          id: string
          kind: Database["public"]["Enums"]["conversation_kind"]
          team_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: Database["public"]["Enums"]["conversation_kind"]
          team_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["conversation_kind"]
          team_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "conversations_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: true
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      follows: {
        Row: {
          created_at: string
          followee_id: string
          follower_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          followee_id: string
          follower_id: string
        }
        Update: {
          created_at?: string
          followee_id?: string
          follower_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "follows_followee_id_fkey"
            columns: ["followee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      group_members: {
        Row: {
          created_at: string
          group_id: string
          role: Database["public"]["Enums"]["group_role"]
          status: Database["public"]["Enums"]["membership_status"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          group_id: string
          role?: Database["public"]["Enums"]["group_role"]
          status?: Database["public"]["Enums"]["membership_status"]
          user_id: string
        }
        Update: {
          created_at?: string
          group_id?: string
          role?: Database["public"]["Enums"]["group_role"]
          status?: Database["public"]["Enums"]["membership_status"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      groups: {
        Row: {
          category: Database["public"]["Enums"]["group_category"]
          created_at: string
          created_by: string | null
          description: string | null
          guidelines: string | null
          id: string
          name: string
          slug: string
          updated_at: string
          visibility: Database["public"]["Enums"]["group_visibility"]
        }
        ComputedFields: never
        Insert: {
          category: Database["public"]["Enums"]["group_category"]
          created_at?: string
          created_by?: string | null
          description?: string | null
          guidelines?: string | null
          id?: string
          name: string
          slug: string
          updated_at?: string
          visibility?: Database["public"]["Enums"]["group_visibility"]
        }
        Update: {
          category?: Database["public"]["Enums"]["group_category"]
          created_at?: string
          created_by?: string | null
          description?: string | null
          guidelines?: string | null
          id?: string
          name?: string
          slug?: string
          updated_at?: string
          visibility?: Database["public"]["Enums"]["group_visibility"]
        }
        Relationships: [
          {
            foreignKeyName: "groups_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      idea_comments: {
        Row: {
          author_id: string
          body: string
          created_at: string
          hidden_at: string | null
          id: string
          idea_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          hidden_at?: string | null
          id?: string
          idea_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          hidden_at?: string | null
          id?: string
          idea_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "idea_comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "idea_comments_idea_id_fkey"
            columns: ["idea_id"]
            isOneToOne: false
            referencedRelation: "ideas"
            referencedColumns: ["id"]
          },
        ]
      }
      idea_follows: {
        Row: {
          created_at: string
          idea_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          idea_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          idea_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "idea_follows_idea_id_fkey"
            columns: ["idea_id"]
            isOneToOne: false
            referencedRelation: "ideas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "idea_follows_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      idea_roles: {
        Row: {
          created_at: string
          filled: boolean
          id: string
          idea_id: string
          skill_id: number | null
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          filled?: boolean
          id?: string
          idea_id: string
          skill_id?: number | null
          title: string
        }
        Update: {
          created_at?: string
          filled?: boolean
          id?: string
          idea_id?: string
          skill_id?: number | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "idea_roles_idea_id_fkey"
            columns: ["idea_id"]
            isOneToOne: false
            referencedRelation: "ideas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "idea_roles_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "skills"
            referencedColumns: ["id"]
          },
        ]
      }
      idea_skills: {
        Row: {
          idea_id: string
          skill_id: number
        }
        ComputedFields: never
        Insert: {
          idea_id: string
          skill_id: number
        }
        Update: {
          idea_id?: string
          skill_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "idea_skills_idea_id_fkey"
            columns: ["idea_id"]
            isOneToOne: false
            referencedRelation: "ideas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "idea_skills_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "skills"
            referencedColumns: ["id"]
          },
        ]
      }
      ideas: {
        Row: {
          archived_at: string | null
          author_id: string
          category: Database["public"]["Enums"]["group_category"]
          created_at: string
          description: string
          featured_until: string
          hidden_at: string | null
          id: string
          language: string
          renewal_count: number
          search: unknown
          title: string
          updated_at: string
          visibility: Database["public"]["Enums"]["visibility"]
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          author_id: string
          category: Database["public"]["Enums"]["group_category"]
          created_at?: string
          description: string
          featured_until?: string
          hidden_at?: string | null
          id?: string
          language?: string
          renewal_count?: number
          search?: never
          title: string
          updated_at?: string
          visibility?: Database["public"]["Enums"]["visibility"]
        }
        Update: {
          archived_at?: string | null
          author_id?: string
          category?: Database["public"]["Enums"]["group_category"]
          created_at?: string
          description?: string
          featured_until?: string
          hidden_at?: string | null
          id?: string
          language?: string
          renewal_count?: number
          search?: never
          title?: string
          updated_at?: string
          visibility?: Database["public"]["Enums"]["visibility"]
        }
        Relationships: [
          {
            foreignKeyName: "ideas_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ideas_language_fkey"
            columns: ["language"]
            isOneToOne: false
            referencedRelation: "languages"
            referencedColumns: ["code"]
          },
        ]
      }
      interests: {
        Row: {
          created_at: string
          id: number
          name_en: string
          name_es: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          name_en: string
          name_es: string
          slug: string
        }
        Update: {
          created_at?: string
          id?: never
          name_en?: string
          name_es?: string
          slug?: string
        }
        Relationships: []
      }
      languages: {
        Row: {
          code: string
          name_en: string
          name_es: string
        }
        ComputedFields: never
        Insert: {
          code: string
          name_en: string
          name_es: string
        }
        Update: {
          code?: string
          name_en?: string
          name_es?: string
        }
        Relationships: []
      }
      match_dismissals: {
        Row: {
          candidate_id: string
          created_at: string
          dismissed_by: string
          idea_id: string
        }
        ComputedFields: never
        Insert: {
          candidate_id: string
          created_at?: string
          dismissed_by: string
          idea_id: string
        }
        Update: {
          candidate_id?: string
          created_at?: string
          dismissed_by?: string
          idea_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "match_dismissals_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_dismissals_dismissed_by_fkey"
            columns: ["dismissed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_dismissals_idea_id_fkey"
            columns: ["idea_id"]
            isOneToOne: false
            referencedRelation: "ideas"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          body: string
          conversation_id: string
          created_at: string
          hidden_at: string | null
          id: string
          sender_id: string | null
        }
        ComputedFields: never
        Insert: {
          body: string
          conversation_id: string
          created_at?: string
          hidden_at?: string | null
          id?: string
          sender_id?: string | null
        }
        Update: {
          body?: string
          conversation_id?: string
          created_at?: string
          hidden_at?: string | null
          id?: string
          sender_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      milestones: {
        Row: {
          completed_at: string | null
          created_at: string
          description: string | null
          due_date: string | null
          id: string
          position: number
          project_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          position?: number
          project_id: string
          title: string
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          position?: number
          project_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "milestones_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      moderation_actions: {
        Row: {
          action: Database["public"]["Enums"]["moderation_action_kind"]
          created_at: string
          id: string
          moderator_id: string | null
          notes: string | null
          report_id: string | null
          target_id: string
          target_type: Database["public"]["Enums"]["report_target"]
        }
        ComputedFields: never
        Insert: {
          action: Database["public"]["Enums"]["moderation_action_kind"]
          created_at?: string
          id?: string
          moderator_id?: string | null
          notes?: string | null
          report_id?: string | null
          target_id: string
          target_type: Database["public"]["Enums"]["report_target"]
        }
        Update: {
          action?: Database["public"]["Enums"]["moderation_action_kind"]
          created_at?: string
          id?: string
          moderator_id?: string | null
          notes?: string | null
          report_id?: string | null
          target_id?: string
          target_type?: Database["public"]["Enums"]["report_target"]
        }
        Relationships: [
          {
            foreignKeyName: "moderation_actions_moderator_id_fkey"
            columns: ["moderator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "moderation_actions_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "reports"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          actor_id: string | null
          created_at: string
          id: number
          payload: NonNullable<Json>
          read_at: string | null
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          id?: never
          payload?: NonNullable<Json>
          read_at?: string | null
          type: string
          user_id: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          id?: never
          payload?: NonNullable<Json>
          read_at?: string | null
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      posts: {
        Row: {
          author_id: string
          body: string
          created_at: string
          group_id: string | null
          hidden_at: string | null
          id: string
          kind: Database["public"]["Enums"]["post_kind"]
          language: string | null
          updated_at: string
          visibility: Database["public"]["Enums"]["visibility"]
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          group_id?: string | null
          hidden_at?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["post_kind"]
          language?: string | null
          updated_at?: string
          visibility?: Database["public"]["Enums"]["visibility"]
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          group_id?: string | null
          hidden_at?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["post_kind"]
          language?: string | null
          updated_at?: string
          visibility?: Database["public"]["Enums"]["visibility"]
        }
        Relationships: [
          {
            foreignKeyName: "posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "posts_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "posts_language_fkey"
            columns: ["language"]
            isOneToOne: false
            referencedRelation: "languages"
            referencedColumns: ["code"]
          },
        ]
      }
      profile_private: {
        Row: {
          created_at: string
          id: string
          legal_name: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          legal_name?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          legal_name?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_private_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          availability: Database["public"]["Enums"]["availability"]
          avatar_url: string | null
          bio: string | null
          collaboration_preferences: string[]
          created_at: string
          discoverable: boolean
          display_name: string
          experience: string | null
          handle: string | null
          headline: string | null
          id: string
          locale: Database["public"]["Enums"]["app_locale"]
          location: string | null
          onboarded_at: string | null
          portfolio_url: string | null
          professional_url: string | null
          show_location: boolean
          timezone: string | null
          updated_at: string
          visibility: Database["public"]["Enums"]["visibility"]
        }
        ComputedFields: never
        Insert: {
          availability?: Database["public"]["Enums"]["availability"]
          avatar_url?: string | null
          bio?: string | null
          collaboration_preferences?: string[]
          created_at?: string
          discoverable?: boolean
          display_name: string
          experience?: string | null
          handle?: string | null
          headline?: string | null
          id: string
          locale?: Database["public"]["Enums"]["app_locale"]
          location?: string | null
          onboarded_at?: string | null
          portfolio_url?: string | null
          professional_url?: string | null
          show_location?: boolean
          timezone?: string | null
          updated_at?: string
          visibility?: Database["public"]["Enums"]["visibility"]
        }
        Update: {
          availability?: Database["public"]["Enums"]["availability"]
          avatar_url?: string | null
          bio?: string | null
          collaboration_preferences?: string[]
          created_at?: string
          discoverable?: boolean
          display_name?: string
          experience?: string | null
          handle?: string | null
          headline?: string | null
          id?: string
          locale?: Database["public"]["Enums"]["app_locale"]
          location?: string | null
          onboarded_at?: string | null
          portfolio_url?: string | null
          professional_url?: string | null
          show_location?: boolean
          timezone?: string | null
          updated_at?: string
          visibility?: Database["public"]["Enums"]["visibility"]
        }
        Relationships: []
      }
      project_files: {
        Row: {
          created_at: string
          file_name: string
          id: string
          mime_type: string
          project_id: string
          size_bytes: number
          storage_path: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name: string
          id?: string
          mime_type: string
          project_id: string
          size_bytes: number
          storage_path: string
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          file_name?: string
          id?: string
          mime_type?: string
          project_id?: string
          size_bytes?: number
          storage_path?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "project_files_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_files_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_public: boolean
          meeting_url: string | null
          state: Database["public"]["Enums"]["project_state"]
          team_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_public?: boolean
          meeting_url?: string | null
          state?: Database["public"]["Enums"]["project_state"]
          team_id: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_public?: boolean
          meeting_url?: string | null
          state?: Database["public"]["Enums"]["project_state"]
          team_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "projects_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: true
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      reactions: {
        Row: {
          created_at: string
          kind: Database["public"]["Enums"]["reaction_kind"]
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          kind?: Database["public"]["Enums"]["reaction_kind"]
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          kind?: Database["public"]["Enums"]["reaction_kind"]
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reactions_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          created_at: string
          details: string | null
          id: string
          priority: number
          reason: Database["public"]["Enums"]["report_reason"]
          reporter_id: string | null
          resolved_at: string | null
          status: Database["public"]["Enums"]["report_status"]
          target_id: string
          target_type: Database["public"]["Enums"]["report_target"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: string | null
          id?: string
          priority?: number
          reason: Database["public"]["Enums"]["report_reason"]
          reporter_id?: string | null
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["report_status"]
          target_id: string
          target_type: Database["public"]["Enums"]["report_target"]
        }
        Update: {
          created_at?: string
          details?: string | null
          id?: string
          priority?: number
          reason?: Database["public"]["Enums"]["report_reason"]
          reporter_id?: string | null
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["report_status"]
          target_id?: string
          target_type?: Database["public"]["Enums"]["report_target"]
        }
        Relationships: [
          {
            foreignKeyName: "reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_posts: {
        Row: {
          created_at: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_posts_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_posts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      skills: {
        Row: {
          created_at: string
          id: number
          name_en: string
          name_es: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          name_en: string
          name_es: string
          slug: string
        }
        Update: {
          created_at?: string
          id?: never
          name_en?: string
          name_es?: string
          slug?: string
        }
        Relationships: []
      }
      tasks: {
        Row: {
          assignee_id: string | null
          completed_at: string | null
          created_at: string
          created_by: string | null
          description: string | null
          due_date: string | null
          id: string
          milestone_id: string | null
          position: number
          project_id: string
          status: Database["public"]["Enums"]["task_status"]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assignee_id?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          milestone_id?: string | null
          position?: number
          project_id: string
          status?: Database["public"]["Enums"]["task_status"]
          title: string
          updated_at?: string
        }
        Update: {
          assignee_id?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          milestone_id?: string | null
          position?: number
          project_id?: string
          status?: Database["public"]["Enums"]["task_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_assignee_id_fkey"
            columns: ["assignee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_milestone_id_fkey"
            columns: ["milestone_id"]
            isOneToOne: false
            referencedRelation: "milestones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      team_members: {
        Row: {
          created_at: string
          role: Database["public"]["Enums"]["team_role"]
          team_id: string
          title: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          role?: Database["public"]["Enums"]["team_role"]
          team_id: string
          title?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          role?: Database["public"]["Enums"]["team_role"]
          team_id?: string
          title?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_members_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      teams: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          idea_id: string | null
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          idea_id?: string | null
          name: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          idea_id?: string | null
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "teams_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teams_idea_id_fkey"
            columns: ["idea_id"]
            isOneToOne: true
            referencedRelation: "ideas"
            referencedColumns: ["id"]
          },
        ]
      }
      translations: {
        Row: {
          body: string
          created_at: string
          id: string
          provider: string
          source_hash: string
          source_id: string
          source_type: string
          target_locale: Database["public"]["Enums"]["app_locale"]
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          provider: string
          source_hash: string
          source_id: string
          source_type: string
          target_locale: Database["public"]["Enums"]["app_locale"]
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          provider?: string
          source_hash?: string
          source_id?: string
          source_type?: string
          target_locale?: Database["public"]["Enums"]["app_locale"]
        }
        Relationships: []
      }
      user_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_interests: {
        Row: {
          created_at: string
          interest_id: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          interest_id: number
          user_id: string
        }
        Update: {
          created_at?: string
          interest_id?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_interests_interest_id_fkey"
            columns: ["interest_id"]
            isOneToOne: false
            referencedRelation: "interests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_interests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_languages: {
        Row: {
          created_at: string
          language_code: string
          proficiency: Database["public"]["Enums"]["proficiency"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          language_code: string
          proficiency?: Database["public"]["Enums"]["proficiency"]
          user_id: string
        }
        Update: {
          created_at?: string
          language_code?: string
          proficiency?: Database["public"]["Enums"]["proficiency"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_languages_language_code_fkey"
            columns: ["language_code"]
            isOneToOne: false
            referencedRelation: "languages"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "user_languages_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          granted_by: string | null
          role: Database["public"]["Enums"]["platform_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          granted_by?: string | null
          role: Database["public"]["Enums"]["platform_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          granted_by?: string | null
          role?: Database["public"]["Enums"]["platform_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_skills: {
        Row: {
          created_at: string
          skill_id: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          skill_id: number
          user_id: string
        }
        Update: {
          created_at?: string
          skill_id?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_skills_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "skills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_skills_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      verification_records: {
        Row: {
          created_at: string
          id: string
          provider: string
          provider_ref: string
          status: Database["public"]["Enums"]["verification_status"]
          user_id: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          provider: string
          provider_ref: string
          status?: Database["public"]["Enums"]["verification_status"]
          user_id: string
          verified_at?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          provider?: string
          provider_ref?: string
          status?: Database["public"]["Enums"]["verification_status"]
          user_id?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "verification_records_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      are_connected: { Args: { a: string; b: string }; Returns: boolean }
      can_view_group: { Args: { g: string }; Returns: boolean }
      can_view_idea: { Args: { i: string }; Returns: boolean }
      can_view_post: { Args: { p: string }; Returns: boolean }
      can_view_profile: { Args: { target: string }; Returns: boolean }
      can_view_source: {
        Args: { p_id: string; p_type: string }
        Returns: boolean
      }
      complete_milestone: { Args: { p_milestone: string }; Returns: undefined }
      create_team: {
        Args: { p_name: string; p_project_title?: string }
        Returns: string
      }
      decide_collaboration_request: {
        Args: { p_accept: boolean; p_request: string }
        Returns: string
      }
      dismiss_recommendation: { Args: { p_id: string }; Returns: undefined }
      expire_collaboration_requests: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      export_my_data: { Args: Record<PropertyKey, never>; Returns: Json }
      has_platform_role: {
        Args: { r: Database["public"]["Enums"]["platform_role"] }
        Returns: boolean
      }
      is_blocked_between: { Args: { a: string; b: string }; Returns: boolean }
      is_blocked_with: { Args: { other: string }; Returns: boolean }
      is_conversation_participant: { Args: { c: string }; Returns: boolean }
      is_group_admin: { Args: { g: string }; Returns: boolean }
      is_group_member: { Args: { g: string }; Returns: boolean }
      is_idea_author: { Args: { i: string }; Returns: boolean }
      is_moderator: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_team_manager: { Args: { t: string }; Returns: boolean }
      is_team_member: { Args: { t: string }; Returns: boolean }
      is_verified: { Args: { u: string }; Returns: boolean }
      mark_notifications_read: {
        Args: { p_ids?: number[] }
        Returns: undefined
      }
      moderate: {
        Args: {
          p_action: Database["public"]["Enums"]["moderation_action_kind"]
          p_notes?: string
          p_report?: string
          p_target_id: string
          p_target_type: Database["public"]["Enums"]["report_target"]
        }
        Returns: string
      }
      my_donations: {
        Args: Record<PropertyKey, never>
        Returns: {
          amount_cents: number
          created_at: string
          currency: string
          recurring: boolean
          status: string
        }[]
      }
      my_stripe_customer: { Args: Record<PropertyKey, never>; Returns: string }
      notify: {
        Args: { p_payload: Json; p_type: string; p_user: string }
        Returns: undefined
      }
      project_team: { Args: { p: string }; Returns: string }
      record_donation: {
        Args: {
          p_amount_cents: number
          p_currency: string
          p_customer_id?: string
          p_livemode: boolean
          p_payment_intent_id?: string
          p_provider_payment_id: string
          p_recurring: boolean
          p_session_id?: string
          p_subscription_id?: string
          p_user_id?: string
        }
        Returns: boolean
      }
      record_donation_refund: {
        Args: { p_amount_refunded_cents: number; p_payment_intent_id: string }
        Returns: number
      }
      renew_idea: { Args: { p_idea: string }; Returns: string }
      start_direct_conversation: { Args: { p_other: string }; Returns: string }
      submit_collaboration_request: {
        Args: { p_idea: string; p_message: string; p_role?: string }
        Returns: string
      }
      suggest_collaborators: {
        Args: { p_idea: string; p_limit?: number }
        Returns: {
          availability: Database["public"]["Enums"]["availability"]
          candidate_id: string
          display_name: string
          handle: string
          headline: string
          matched_skills: string[]
          score: number
          shared_interests: number
          shared_language: boolean
          timezone: string
        }[]
      }
      withdraw_collaboration_request: {
        Args: { p_request: string }
        Returns: undefined
      }
      word_count: { Args: { t: string }; Returns: number }
      write_audit: {
        Args: {
          p_action: string
          p_details?: Json
          p_target_id: string
          p_target_type: string
        }
        Returns: undefined
      }
    }
    Enums: {
      ai_agent:
        | "community"
        | "teammatch"
        | "idea"
        | "research"
        | "project"
        | "translation"
        | "safety"
        | "support"
        | "impact"
      ai_run_status:
        | "queued"
        | "running"
        | "awaiting_approval"
        | "succeeded"
        | "failed"
        | "rejected"
      app_locale: "en" | "es"
      availability:
        | "not_available"
        | "few_hours_week"
        | "part_time"
        | "full_time"
      connection_status: "pending" | "accepted" | "declined"
      conversation_kind: "direct" | "team"
      group_category:
        | "education"
        | "science"
        | "technology"
        | "ai"
        | "entrepreneurship"
        | "art"
        | "environment"
        | "community_development"
        | "humanitarian"
      group_role: "admin" | "member"
      group_visibility: "public" | "private"
      membership_status: "active" | "pending"
      moderation_action_kind:
        | "dismiss"
        | "hide"
        | "unhide"
        | "warn"
        | "suspend_temp"
        | "escalate"
      platform_role: "moderator" | "admin"
      post_kind: "post" | "question" | "project_update"
      proficiency: "basic" | "conversational" | "fluent" | "native"
      project_state:
        | "proposed"
        | "recruiting"
        | "active"
        | "paused"
        | "completed"
        | "archived"
      reaction_kind: "like" | "insightful" | "support"
      report_reason:
        | "spam"
        | "harassment"
        | "hate"
        | "misinformation"
        | "inappropriate"
        | "impersonation"
        | "other"
      report_status: "open" | "reviewing" | "actioned" | "dismissed"
      report_target:
        | "post"
        | "comment"
        | "idea"
        | "idea_comment"
        | "profile"
        | "group"
        | "message"
      request_status:
        | "pending"
        | "accepted"
        | "declined"
        | "expired"
        | "withdrawn"
      task_status: "backlog" | "todo" | "in_progress" | "review" | "completed"
      team_role: "manager" | "member"
      verification_status: "pending" | "verified" | "failed" | "revoked"
      visibility: "public" | "members"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      ai_agent: [
        "community",
        "teammatch",
        "idea",
        "research",
        "project",
        "translation",
        "safety",
        "support",
        "impact",
      ],
      ai_run_status: [
        "queued",
        "running",
        "awaiting_approval",
        "succeeded",
        "failed",
        "rejected",
      ],
      app_locale: ["en", "es"],
      availability: [
        "not_available",
        "few_hours_week",
        "part_time",
        "full_time",
      ],
      connection_status: ["pending", "accepted", "declined"],
      conversation_kind: ["direct", "team"],
      group_category: [
        "education",
        "science",
        "technology",
        "ai",
        "entrepreneurship",
        "art",
        "environment",
        "community_development",
        "humanitarian",
      ],
      group_role: ["admin", "member"],
      group_visibility: ["public", "private"],
      membership_status: ["active", "pending"],
      moderation_action_kind: [
        "dismiss",
        "hide",
        "unhide",
        "warn",
        "suspend_temp",
        "escalate",
      ],
      platform_role: ["moderator", "admin"],
      post_kind: ["post", "question", "project_update"],
      proficiency: ["basic", "conversational", "fluent", "native"],
      project_state: [
        "proposed",
        "recruiting",
        "active",
        "paused",
        "completed",
        "archived",
      ],
      reaction_kind: ["like", "insightful", "support"],
      report_reason: [
        "spam",
        "harassment",
        "hate",
        "misinformation",
        "inappropriate",
        "impersonation",
        "other",
      ],
      report_status: ["open", "reviewing", "actioned", "dismissed"],
      report_target: [
        "post",
        "comment",
        "idea",
        "idea_comment",
        "profile",
        "group",
        "message",
      ],
      request_status: [
        "pending",
        "accepted",
        "declined",
        "expired",
        "withdrawn",
      ],
      task_status: ["backlog", "todo", "in_progress", "review", "completed"],
      team_role: ["manager", "member"],
      verification_status: ["pending", "verified", "failed", "revoked"],
      visibility: ["public", "members"],
    },
  },
} as const
