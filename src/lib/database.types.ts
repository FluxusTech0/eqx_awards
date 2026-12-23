// Gerado por scripts/gen-types.mjs. Não edite à mão.

export type EventStatus = 'draft' | 'voting_open' | 'voting_closed' | 'ceremony' | 'archived';

export type AdminsRow = {
  user_id: string;
  email: string;
  created_at: string;
};

export type AppSettingsRow = {
  id: boolean;
  site_name: string;
  tagline: string;
  intro_text: string | null;
  primary_color: string;
  logo_media_id: string | null;
  background_media_id: string | null;
  active_event_id: string | null;
  updated_at: string;
};

export type CategoriesRow = {
  id: string;
  event_id: string;
  name: string;
  description: string | null;
  icon: string | null;
  display_order: number;
  is_active: boolean;
  presentation_text: string | null;
  image_media_id: string | null;
  background_media_id: string | null;
  suspense_audio_media_id: string | null;
  winner_audio_media_id: string | null;
  sfx_media_id: string | null;
  created_at: string;
};

export type CategoryResultsRow = {
  category_id: string;
  nominee_id: string;
  votes_count: number;
  revealed_at: string | null;
};

export type ClipsRow = {
  id: string;
  title: string;
  game: string;
  url: string;
  display_order: number;
};

export type EventsRow = {
  id: string;
  name: string;
  year: number;
  status: EventStatus;
  voting_starts_at: string | null;
  voting_ends_at: string | null;
  ceremony_at: string | null;
  allow_vote_change: boolean;
  tie_rule: string;
  opening_text: string | null;
  closing_text: string | null;
  created_at: string;
  background_media_id: string | null;
  opening_audio_media_id: string | null;
  suspense_audio_media_id: string | null;
  winner_audio_media_id: string | null;
  applause_audio_media_id: string | null;
  default_volume: number;
  suspense_seconds: number;
  countdown_seconds: number;
  confetti_enabled: boolean;
  transition_audio_media_id: string | null;
  nominee_animation: string;
  nominee_seconds: number;
  is_test: boolean;
};

export type MediaAssetsRow = {
  id: string;
  bucket: string;
  storage_path: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  description: string | null;
  purpose: string;
  event_id: string | null;
  created_at: string;
};

export type NomineesRow = {
  id: string;
  category_id: string;
  participant_id: string | null;
  phrase_id: string | null;
  name: string;
  description: string | null;
  image_media_id: string | null;
  display_order: number;
  created_at: string;
  imported_votes: number | null;
};

export type ParticipantCodesRow = {
  participant_id: string;
  code_hash: string;
};

export type ParticipantsRow = {
  id: string;
  display_name: string;
  avatar_media_id: string | null;
  can_vote: boolean;
  has_code: boolean;
  created_at: string;
};

export type PhrasesRow = {
  id: string;
  kind: string;
  text: string;
  author_participant_id: string | null;
  author_name: string | null;
  happened_on: string | null;
  year: number;
  context: string | null;
  description: string | null;
  discord_message_url: string | null;
  tags: string[];
  is_favorite: boolean;
  status: string;
  media_id: string | null;
  created_at: string;
  related_category: string | null;
};

export type VoterSessionsRow = {
  user_id: string;
  participant_id: string;
};

export type VotesRow = {
  id: string;
  voter_id: string;
  category_id: string;
  nominee_id: string;
  created_at: string;
  updated_at: string;
};

type Table<Row> = { Row: Row; Insert: Partial<Row>; Update: Partial<Row>; Relationships: [] };
type NoArgs = Record<never, never>;

export type Database = {
  public: {
    Tables: {
      admins: Table<AdminsRow>;
      app_settings: Table<AppSettingsRow>;
      categories: Table<CategoriesRow>;
      category_results: Table<CategoryResultsRow>;
      clips: Table<ClipsRow>;
      events: Table<EventsRow>;
      media_assets: Table<MediaAssetsRow>;
      nominees: Table<NomineesRow>;
      participant_codes: Table<ParticipantCodesRow>;
      participants: Table<ParticipantsRow>;
      phrases: Table<PhrasesRow>;
      voter_sessions: Table<VoterSessionsRow>;
      votes: Table<VotesRow>;
    };
    Views: Record<never, never>;
    Functions: {
      is_admin: { Args: NoArgs; Returns: boolean };
      delete_test_event: { Args: { p_event_id: string }; Returns: undefined };
      current_voter: { Args: NoArgs; Returns: { id: string; display_name: string }[] };
      category_nominees: {
        Args: { p_category_id: string };
        Returns: { id: string; name: string; description: string | null; image_media_id: string | null; kind: 'phrase' | 'moment' | null; context: string | null; happened_on: string | null }[];
      };
      hall_results: {
        Args: NoArgs;
        Returns: { category_id: string; nominee_id: string; name: string; description: string | null; votes_count: number }[];
      };
      phrase_archive: {
        Args: NoArgs;
        Returns: { id: string; text: string; author_name: string | null; year: number }[];
      };
      list_clips: {
        Args: NoArgs;
        Returns: { id: string; title: string; game: string; url: string }[];
      };
      list_voters: { Args: NoArgs; Returns: { id: string; display_name: string }[] };
      claim_code: { Args: { p_participant_id: string; p_code: string }; Returns: undefined };
      generate_code: { Args: { p_participant_id: string }; Returns: string };
      add_admin: { Args: { p_email: string }; Returns: undefined };
      cast_vote: { Args: { p_category_id: string; p_nominee_id: string }; Returns: undefined };
      get_tally: {
        Args: { p_event_id: string };
        Returns: { category_id: string; nominee_id: string; votes_count: number }[];
      };
      close_voting: { Args: { p_event_id: string }; Returns: undefined };
      set_winner: { Args: { p_category_id: string; p_nominee_id: string }; Returns: undefined };
      reveal_category: { Args: { p_category_id: string }; Returns: undefined };
      get_vote_stats: {
        Args: { p_event_id: string };
        Returns: { total_votes: number; total_voters: number }[];
      };
    };
    Enums: { event_status: EventStatus };
    CompositeTypes: Record<never, never>;
  };
};
