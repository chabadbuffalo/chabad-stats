<?php
/**
 * Chabad Stats on its own address, for example stats.yourdomain.org (recommended; Sites & Setup → The app).
 * - Off (the default): the app is at yoursite/stats.
 * - On: the app is the front page of the own address, with its API under /wp-json/cbv/. Nothing else of the website answers
 *   there. yoursite/stats sends people to it, already signed in, with a one-time ticket (60 seconds, single use).
 *   Links shared earlier under yoursite/stats keep working.
 * - The own address must reach this same WordPress: in the hosting panel, add the subdomain with the SAME folder (document
 *   root) as the website, and turn on HTTPS for it. Setup checks it before it is used.
 * - WordPress's own sign-in cookie belongs to the website, so on the own address people get a Chabad Stats session that
 *   remembers who they are. It stops working when they may no longer open Chabad Stats.
 * Options: cbv_app_host, cbv_app_live ("1" = in use). Emergency switch back:  wp option delete cbv_app_live
 */
if ( ! defined( 'ABSPATH' ) ) exit;

define( 'CBV_COOKIE', 'cbv_session' );
define( 'CBV_SESSION_DAYS', 30 );

/** "stats.yourdomain.org" from whatever was typed, or '' if it is not a usable address. */
function cbv_host_clean( $h ) {
	$h = preg_replace( array( '#^[a-z]+://#', '#[/?\#].*$#' ), '', strtolower( trim( (string) $h ) ) );
	if ( ! parse_url( home_url(), PHP_URL_PORT ) ) $h = preg_replace( '/:\d+$/', '', $h );
	if ( ! preg_match( '/^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}(:\d+)?$/', $h ) ) return '';
	$bare = function ( $x ) { return preg_replace( '/^www\./', '', $x ); };
	return $bare( preg_replace( '/:\d+$/', '', $h ) ) === $bare( strtolower( (string) parse_url( home_url(), PHP_URL_HOST ) ) ) ? '' : $h; // must differ from the website
}
function cbv_app_host() { static $h = null; return null === $h ? $h = cbv_host_clean( get_option( 'cbv_app_host', '' ) ) : $h; }
function cbv_req_host() { return preg_replace( '/:(80|443)$/', '', strtolower( (string) ( $_SERVER['HTTP_HOST'] ?? '' ) ) ); }
function cbv_app_live() { return '' !== cbv_app_host() && '1' === (string) get_option( 'cbv_app_live', '' ); }
function cbv_on_app_host() { return '' !== cbv_app_host() && cbv_app_host() === cbv_req_host(); }
function cbv_scheme() { return 'http' === parse_url( home_url(), PHP_URL_SCHEME ) ? 'http' : 'https'; }
/** yoursite/stats, whether or not an own address is in use */
function cbv_site_app() { return home_url( '/' . CBV_SLUG ); }
/** The API on the address being used right now. */
function cbv_rest( $path = '' ) { return cbv_on_app_host() ? CBV_URL . '/wp-json/cbv/v1/' . $path : rest_url( 'cbv/v1/' . $path ); }

add_filter( 'allowed_redirect_hosts', function ( $h ) { if ( cbv_app_host() ) $h[] = preg_replace( '/:\d+$/', '', cbv_app_host() ); return $h; } );

/* ---------- sessions on the own address ---------- */
function cbv_session_cookie( $tok, $exp ) { setcookie( CBV_COOKIE, $tok, array( 'expires' => $exp, 'path' => '/', 'secure' => 'https' === cbv_scheme(), 'httponly' => true, 'samesite' => 'Lax' ) ); }
function cbv_uid_ok( $uid ) { return $uid && ( user_can( $uid, 'manage_options' ) || ( cbv_opt( 'editors' ) && user_can( $uid, 'edit_others_posts' ) ) ); }
/** Chabad Mail's team login, when that plugin is here too: changes when its password changes, so old sessions end. */
function cbv_team_sig() { return function_exists( 'cbm_pass_sig' ) && get_option( 'cbm_pass_hash' ) ? cbm_pass_sig() : ''; }
/** Changes when the person's WordPress password changes, so old sessions end. */
function cbv_uid_sig( $uid ) { $u = get_userdata( $uid ); return $u ? substr( hash_hmac( 'sha256', $u->user_pass, wp_salt( 'auth' ) ), 0, 16 ) : ''; }
function cbv_session_start( $uid, $team ) {
	$all = array_filter( (array) get_option( 'cbv_sessions', array() ), function ( $x ) { return is_array( $x ) && $x['exp'] > time(); } );
	uasort( $all, function ( $a, $b ) { return $b['exp'] - $a['exp']; } );
	$all = array_slice( $all, 0, 49, true );
	$tok = wp_generate_password( 40, false, false );
	$exp = time() + CBV_SESSION_DAYS * DAY_IN_SECONDS;
	$all[ hash( 'sha256', $tok ) ] = array( 'exp' => $exp, 'uid' => (int) $uid, 'team' => $uid ? cbv_uid_sig( $uid ) : (string) $team );
	update_option( 'cbv_sessions', $all, false );
	cbv_session_cookie( $tok, $exp );
}
/** The session of this request { hash, uid, csrf }, or false. Only on the own address. */
function cbv_session() {
	static $s = null;
	if ( null !== $s ) return $s;
	$s   = false;
	$tok = (string) ( $_COOKIE[ CBV_COOKIE ] ?? '' );
	if ( ! cbv_app_live() || ! cbv_on_app_host() || ! preg_match( '/^[A-Za-z0-9]{40}$/', $tok ) ) return $s;
	$h = hash( 'sha256', $tok );
	$x = ( (array) get_option( 'cbv_sessions', array() ) )[ $h ] ?? null;
	if ( ! $x || $x['exp'] <= time() ) return $s;
	if ( $x['uid'] ? ( ! cbv_uid_ok( $x['uid'] ) || $x['team'] !== cbv_uid_sig( $x['uid'] ) ) : ( '' === $x['team'] || $x['team'] !== cbv_team_sig() ) ) return $s;
	return $s = array( 'hash' => $h, 'uid' => (int) $x['uid'], 'csrf' => hash_hmac( 'sha256', $tok, wp_salt( 'auth' ) ) );
}
function cbv_token_ok( $s ) { return $s && hash_equals( $s['csrf'], (string) ( $_SERVER['HTTP_X_CBV_TOKEN'] ?? '' ) ); }
/** The team login on the own address (its API calls must carry the page's token). */
function cbv_team_can() { $s = cbv_session(); return $s && ! $s['uid'] && cbv_token_ok( $s ); }

add_filter( 'determine_current_user', function ( $uid ) {
	if ( ! cbv_on_app_host() ) return $uid;
	$s = cbv_session();
	if ( ! $s || ! $s['uid'] ) return 0;
	$rest = isset( $_GET['rest_route'] ) || false !== strpos( (string) ( $_SERVER['REQUEST_URI'] ?? '' ), '/wp-json/' );
	return ( ! $rest && 'GET' === ( $_SERVER['REQUEST_METHOD'] ?? '' ) ) || cbv_token_ok( $s ) ? $s['uid'] : 0;
}, 99 );

function cbv_keep_view() { $q = array(); foreach ( array( 'site', 'view', 'app' ) as $k ) if ( isset( $_GET[ $k ] ) && is_string( $_GET[ $k ] ) ) $q[ $k ] = wp_unslash( $_GET[ $k ] ); return $q; }

/** yoursite/stats while the own address is in use: go there, signed in. */
function cbv_handoff( $uid, $team = '' ) {
	$k = wp_generate_password( 40, false, false );
	set_transient( 'cbv_sso_' . hash( 'sha256', $k ), array( 'uid' => (int) $uid, 'team' => (string) $team ), MINUTE_IN_SECONDS );
	wp_redirect( CBV_URL . '/?' . http_build_query( cbv_keep_view() + array( 'sso' => $k ) ), 302 );
	exit;
}

/** Everything the own address answers. Returns for the API and for the paths front.php handles there. */
function cbv_app_host_gate( $p ) {
	if ( preg_match( '#^/wp-json/cbv/#', $p ) || ( isset( $_GET['rest_route'] ) && 0 === strpos( (string) $_GET['rest_route'], '/cbv/' ) ) ) return false;
	$qs = (string) parse_url( $_SERVER['REQUEST_URI'] ?? '', PHP_URL_QUERY );
	if ( '/robots.txt' === $p ) { header( 'Content-Type: text/plain; charset=utf-8' ); echo "User-agent: *\nDisallow: /\n"; exit; }
	if ( ! cbv_app_live() || ! preg_match( '#^/($|sw\.js$|manifest\.webmanifest$|[nqplr]/)#', $p ) ) { wp_redirect( home_url( $p ) . ( '' !== $qs ? '?' . $qs : '' ), 302 ); exit; }
	return true;
}

/** The app page on the own address. */
function cbv_app_host_page() {
	if ( isset( $_GET['sso'] ) ) {
		$key = 'cbv_sso_' . hash( 'sha256', (string) wp_unslash( $_GET['sso'] ) );
		$t   = get_transient( $key );
		delete_transient( $key );
		if ( is_array( $t ) && ( $t['uid'] ? cbv_uid_ok( $t['uid'] ) : ( '' !== $t['team'] && $t['team'] === cbv_team_sig() ) ) ) cbv_session_start( $t['uid'], $t['team'] );
		wp_redirect( CBV_URL . '/?' . http_build_query( cbv_keep_view() + array( 'in' => 1 ) ), 303 );
		exit;
	}
	$s = cbv_session();
	if ( isset( $_GET['signout'] ) ) {
		if ( $s ) { $all = (array) get_option( 'cbv_sessions', array() ); unset( $all[ $s['hash'] ] ); update_option( 'cbv_sessions', $all, false ); }
		cbv_session_cookie( '', 1 );
		cbv_app_host_note( 'You are signed out of Chabad Stats on this device.' );
	}
	if ( $s ) cbv_front_app( array( 'own' => $s['csrf'], 'admin' => $s['uid'] ? admin_url() : '', 'signout' => CBV_URL . '/?signout=1' ) );
	if ( isset( $_GET['in'] ) ) cbv_app_host_note( 'Sign-in did not finish. Please allow cookies for this address and try again.' );
	wp_redirect( cbv_site_app() . '/?' . http_build_query( cbv_keep_view() ), 302 ); // sign in on the website, then straight back here
	exit;
}
function cbv_app_host_note( $text ) {
	echo '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Chabad Stats</title></head><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#eef2f8;color:#1d2733;font:17px/1.5 system-ui,sans-serif;text-align:center"><main style="padding:24px"><p>' . esc_html( $text ) . '</p><p><a style="display:inline-block;padding:10px 22px;border-radius:22px;background:#1b4580;color:#fff;text-decoration:none" href="' . esc_url( cbv_site_app() . '/' ) . '">Sign in</a></p></main></body></html>';
	exit;
}

/* ---------- the address check: only this WordPress can sign the answer ---------- */
function cbv_hostcheck_sig( $host, $t ) { return hash_hmac( 'sha256', 'cbv-host|' . $host . '|' . (int) $t, wp_salt( 'auth' ) ); }
add_action( 'rest_api_init', function () {
	register_rest_route( 'cbv/v1', '/hostcheck', array( 'methods' => 'GET', 'permission_callback' => '__return_true', 'callback' => function () {
		$t = time(); $h = cbv_req_host();
		$r = new WP_REST_Response( array( 'host' => $h, 't' => $t, 'sig' => cbv_hostcheck_sig( $h, $t ) ) );
		$r->header( 'Access-Control-Allow-Origin', '*' );
		return $r;
	} ) );
} );
/** Save the address from Setup; returns the message key. The browser's check is used first, then one from the server. */
function cbv_app_host_save( $p ) {
	if ( ! empty( $p['off'] ) ) { delete_option( 'cbv_app_live' ); return 'hostoff'; }
	$h = cbv_host_clean( $p['host'] ?? '' );
	if ( '' === $h ) return 'hostbad';
	update_option( 'cbv_app_host', $h, true );
	delete_option( 'cbv_app_live' );
	$t = (int) ( $p['chk_t'] ?? 0 );
	if ( ! $t || abs( time() - $t ) > 900 || ! hash_equals( cbv_hostcheck_sig( $h, $t ), (string) ( $p['chk_sig'] ?? '' ) ) ) {
		$r = wp_remote_get( cbv_scheme() . '://' . $h . '/wp-json/cbv/v1/hostcheck', array( 'timeout' => 12, 'redirection' => 0 ) );
		$d = is_wp_error( $r ) ? null : json_decode( (string) wp_remote_retrieve_body( $r ), true );
		if ( ! is_array( $d ) || empty( $d['sig'] ) || ! hash_equals( cbv_hostcheck_sig( $h, (int) $d['t'] ), (string) $d['sig'] ) ) return 'hostfail';
	}
	update_option( 'cbv_app_live', '1', true );
	return 'hoston';
}
function cbv_app_host_form( $form ) {
	echo '<h2 style="margin-top:28px">Own address (recommended)</h2>';
	if ( '' === (string) get_option( 'permalink_structure' ) ) { echo '<p>Needs “pretty” permalinks (Settings → Permalinks).</p>'; return; }
	$sug = 'stats.' . preg_replace( '/^www\./', '', (string) parse_url( home_url(), PHP_URL_HOST ) );
	$form( 'host' );
	if ( cbv_app_live() ) {
		echo '<p>Chabad Stats is at <a href="' . esc_url( CBV_URL . '/' ) . '" target="_blank"><b>' . esc_html( cbv_app_host() ) . '</b></a>. ' . esc_html( preg_replace( '#^https?://#', '', cbv_site_app() ) ) . ' sends people there.</p><input type="hidden" name="off" value="1"><p><button class="button">Go back to ' . esc_html( preg_replace( '#^https?://#', '', cbv_site_app() ) ) . '</button></p></form>';
		return;
	}
	echo '<p>Use an address like <b>' . esc_html( $sug ) . '</b> instead of ' . esc_html( preg_replace( '#^https?://#', '', cbv_site_app() ) ) . '. Best done before you install the phone app.</p><ol><li>In your hosting panel, add the subdomain with the <b>same folder (document root)</b> as this website: <code>' . esc_html( untrailingslashit( ABSPATH ) ) . '</code></li><li>Turn on HTTPS for it.</li><li>Type it here:</li></ol>'
		. '<p><input name="host" class="regular-text" value="' . esc_attr( cbv_app_host() ?: $sug ) . '"> <input type="hidden" name="chk_t"><input type="hidden" name="chk_sig"><button class="button button-primary" id="cbv-host-go">Check and use this address</button></p></form>'
		. '<script>(function(){var b=document.getElementById("cbv-host-go"),f=b.form;f.addEventListener("submit",function(e){if(f.dataset.ok)return;e.preventDefault();b.disabled=true;b.textContent="Checking…";var go=function(){f.dataset.ok=1;f.submit()},h=f.host.value.trim().replace(/^https?:\/\//,"").replace(/\/.*$/,"");var t=setTimeout(go,9000);fetch(' . wp_json_encode( cbv_scheme() . '://' ) . '+h+"/wp-json/cbv/v1/hostcheck?_="+Date.now(),{credentials:"omit",cache:"no-store"}).then(function(r){return r.json()}).then(function(d){f.chk_t.value=d.t||"";f.chk_sig.value=d.sig||""}).catch(function(){}).then(function(){clearTimeout(t);go()})})})();</script>';
}
