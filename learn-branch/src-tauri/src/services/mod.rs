// Business logic services module

pub mod context_builder;
pub mod deepseek_client;
pub mod draft_store;
pub mod error;
pub mod organizer;
pub mod summary_renderer;
pub mod vault_manager;

// Re-export command-facing services.
pub use organizer::SessionOrganizer;
pub use summary_renderer::SummaryRenderer;
