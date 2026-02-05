use oauth2::{
    basic::BasicClient, AuthUrl, ClientId, ClientSecret, RedirectUrl, TokenUrl,
    AuthorizationCode, CsrfToken, Scope, TokenResponse,
};
use reqwest::Client as HttpClient;
use serde::Deserialize;

use crate::config::Config;

#[derive(Debug, Deserialize)]
pub struct GoogleUserInfo {
    pub id: String,
    pub email: String,
    pub name: Option<String>,
    pub picture: Option<String>,
}

pub fn create_oauth_client(config: &Config) -> BasicClient {
    let google_client_id = ClientId::new(config.google_client_id.clone());
    let google_client_secret = ClientSecret::new(config.google_client_secret.clone());
    let auth_url = AuthUrl::new("https://accounts.google.com/o/oauth2/v2/auth".to_string())
        .expect("Invalid authorization endpoint URL");
    let token_url = TokenUrl::new("https://www.googleapis.com/oauth2/v3/token".to_string())
        .expect("Invalid token endpoint URL");

    BasicClient::new(
        google_client_id,
        Some(google_client_secret),
        auth_url,
        Some(token_url),
    )
    .set_redirect_uri(
        RedirectUrl::new(config.google_redirect_uri.clone())
            .expect("Invalid redirect URL"),
    )
}

pub fn get_auth_url(client: &BasicClient) -> (String, CsrfToken) {
    let (auth_url, csrf_token) = client
        .authorize_url(CsrfToken::new_random)
        .add_scope(Scope::new("openid".to_string()))
        .add_scope(Scope::new("email".to_string()))
        .add_scope(Scope::new("profile".to_string()))
        .url();

    (auth_url.to_string(), csrf_token)
}

pub async fn exchange_code(
    client: &BasicClient,
    code: &str,
) -> Result<String, Box<dyn std::error::Error + Send + Sync>> {
    let token = client
        .exchange_code(AuthorizationCode::new(code.to_string()))
        .request_async(oauth2::reqwest::async_http_client)
        .await?;

    Ok(token.access_token().secret().clone())
}

pub async fn get_user_info(access_token: &str) -> Result<GoogleUserInfo, reqwest::Error> {
    let client = HttpClient::new();
    let user_info: GoogleUserInfo = client
        .get("https://www.googleapis.com/oauth2/v1/userinfo")
        .bearer_auth(access_token)
        .send()
        .await?
        .json()
        .await?;

    Ok(user_info)
}
