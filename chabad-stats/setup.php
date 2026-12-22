<?php
/**
 * wp-admin → Chabad Stats → Sites & Setup: the sites, the tag for each, what is recorded, and a checklist.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

add_action( 'admin_post_cbv_setup', function () {
	if ( ! current_user_can( 'manage_options' ) ) wp_die( 'Not allowed.', '', array( 'response' => 403 ) );
	check_admin_referer( 'cbv_setup' );
	$p  = wp_unslash( $_POST );
	$do = (string) ( $p['do'] ?? '' );
	$m  = 'saved';
	if ( 'add' === $do ) $m = cbv_site_add( (string) ( $p['address'] ?? '' ), (string) ( $p['name'] ?? '' ) ) ? 'added' : 'badsite';
	elseif ( 'remove' === $do ) $m = cbv_site_remove( sanitize_key( $p['site'] ?? '' ) ) ? 'removed' : 'badsite';
	elseif ( 'geo' === $do ) { wp_schedule_single_event( time() - 1, 'cbv_geoip_first' ); if ( ! get_option( 'cbv_geo_ok' ) ) wp_schedule_single_event( time(), 'cbv_places_first' ); spawn_cron(); $m = 'geo'; }
	elseif ( 'host' === $do ) $m = cbv_app_host_save( $p );
	elseif ( 'save' === $do ) {
		$o = cbv_opts();
		foreach ( array( 'replay', 'heat', 'auto', 'staff', 'gpc', 'geo', 'editors', 'wipe' ) as $k ) $o[ $k ] = empty( $p[ $k ] ) ? 0 : 1;
		$o['inputs'] = in_array( $p['inputs'] ?? '', array( 'hide', 'show', 'strict' ), true ) ? $p['inputs'] : 'hide';
		$o['block']  = substr( trim( preg_replace( '/[<>{}]/', '', sanitize_text_field( (string) ( $p['block'] ?? '' ) ) ) ), 0, 300 );
		$o['keep']   = max( 1, min( 365, (int) ( $p['keep'] ?? 30 ) ) );
		$o['skip_ips']    = array_values( array_filter( preg_split( '/[\s,;]+/', (string) ( $p['skip_ips'] ?? '' ) ), function ( $x ) { return (bool) filter_var( $x, FILTER_VALIDATE_IP ); } ) );
		$o['skip_places'] = array_values( array_filter( array_map( 'sanitize_text_field', array_map( 'trim', explode( ',', (string) ( $p['skip_places'] ?? '' ) ) ) ) ) );
		update_option( 'cbv_opts', $o, true );
		if ( ! $o['geo'] ) { foreach ( array( 'city', 'asn' ) as $k ) @unlink( cbv_geo_file( $k ) ); wp_clear_scheduled_hook( 'cbv_geoip_weekly' ); }
		$slug = sanitize_title( (string) ( $p['slug'] ?? '' ) );
		if ( $slug && $slug !== CBV_SLUG ) { if ( get_page_by_path( $slug ) || in_array( $slug, array( 'wp-admin', 'wp-json', 'wp-content', 'wp-includes' ), true ) ) $m = 'badslug'; else update_option( 'cbv_slug', $slug, true ); }
	}
	wp_safe_redirect( admin_url( 'admin.php?page=chabad-stats-setup&m=' . $m ) );
	exit;
} );

/** [ok (1 yes, 0 no, 2 waiting), text] for each line of the checklist */
function cbv_checks() {
	global $wpdb;
	$c = array();
	$d = CBV_DATA;
	$ok = is_dir( $d ) && is_writable( $d );
	$c[] = array( $ok ? 1 : 0, $ok ? 'Private folder for recordings is ready.' : 'No private folder: this website may not write files. Make a folder that PHP can write to and add <code>define( \'CBV_DATA\', \'/full/path\' );</code> to wp-config.php.' );
	$n = (int) $wpdb->get_var( 'SELECT COUNT(*) FROM ' . cbv_own_t()['hit'] . ' WHERE type = 1' );
	$c[] = array( $n ? 1 : 2, $n ? number_format_i18n( $n ) . ' page views recorded so far.' : 'No visits recorded yet. Open your website in a private window (signed-in staff are not counted) and look again. If the site uses a caching plugin, clear its cache once.' );
	$pretty = '' !== (string) get_option( 'permalink_structure' );
	$c[] = array( $pretty ? 1 : 0, $pretty ? 'The app is at <a href="' . esc_url( CBV_URL . '/' ) . '" target="_blank">' . esc_html( preg_replace( '#^https?://#', '', CBV_URL ) ) . '</a>. Open it on your phone to install it.' : 'Permalinks are set to “Plain”, so the app only works inside wp-admin. Choose any other setting under <a href="' . esc_url( admin_url( 'options-permalink.php' ) ) . '">Settings → Permalinks</a>.' );
	$https = 'https' === parse_url( home_url(), PHP_URL_SCHEME );
	if ( ! $https ) $c[] = array( 0, 'The website’s address does not start with https://. The phone app and notifications need it.' );
	$z = (string) get_option( 'timezone_string' );
	$c[] = array( $z ? 1 : 0, $z ? 'Time zone: ' . esc_html( $z ) . '.' : 'Choose your <b>city</b> as the time zone under <a href="' . esc_url( admin_url( 'options-general.php' ) ) . '">Settings → General</a>, so days, reports and Shabbat follow your clock.' );
	if ( cbv_opt( 'geo' ) ) {
		$have = is_file( cbv_geo_file( 'city' ) ) && is_file( cbv_geo_file( 'asn' ) );
		$st   = (array) get_option( 'cbv_geoip_state', array() );
		$bad  = array_filter( array( $st['city'] ?? '', $st['asn'] ?? '' ), function ( $x ) { return $x && ! in_array( $x, array( 'updated', 'current' ), true ); } );
		$c[]  = array( $have ? 1 : ( $bad ? 0 : 2 ), $have ? 'City and provider files are on this server.' : ( $bad ? 'City and provider files could not be downloaded (' . esc_html( implode( ', ', array_unique( $bad ) ) ) . ').' : 'City and provider files are being downloaded (about 135 MB, a few minutes).' ) );
	}
	$late = wp_next_scheduled( 'cbv_alert_tick' );
	$c[] = array( $late && $late < time() - 1800 ? 0 : 1, $late && $late < time() - 1800 ? 'WordPress’s timer is behind, so reports and alerts will be late. Add a real cron job (see the setup guide).' : 'WordPress’s timer is running (reports, alerts, clean-up).' );
	return $c;
}

function cbv_setup_page() {
	$o = cbv_opts();
	$msg = array( 'saved' => 'Saved.', 'hoston' => 'Chabad Stats now has its own address. Open it and install the phone app from there.', 'hostoff' => 'Chabad Stats is back on the website’s address.', 'hostbad' => 'That is not a usable address. It must be different from the website’s, like stats.yourdomain.org.', 'hostfail' => 'That address does not reach this website yet, so nothing was changed. Check that the subdomain uses the same folder, has HTTPS, and that its DNS record exists (it can take an hour).', 'added' => 'Site added. Put its tag on that site (below).', 'removed' => 'The site and everything recorded for it were deleted.', 'badsite' => 'That address could not be used, or the site is already on the list.', 'badslug' => 'Saved, but that address is already used by a page on this website. The app stays where it was.', 'geo' => 'The download has started. Look again in a few minutes.' )[ sanitize_key( $_GET['m'] ?? '' ) ] ?? '';
	$form = function ( $do ) { echo '<form method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '"><input type="hidden" name="action" value="cbv_setup"><input type="hidden" name="do" value="' . esc_attr( $do ) . '">'; wp_nonce_field( 'cbv_setup' ); };
	$chk  = function ( $k, $text ) use ( $o ) { echo '<label style="display:block;margin:6px 0"><input type="checkbox" name="' . esc_attr( $k ) . '" value="1"' . checked( ! empty( $o[ $k ] ), true, false ) . '> ' . $text . '</label>'; };
	$own  = cbv_site_of_origin( home_url() );
	$sites = cbv_sites();
	echo '<div class="wrap" style="max-width:900px"><h1>Chabad Stats: Sites &amp; Setup</h1>';
	if ( $msg ) echo '<div class="notice notice-' . ( in_array( $_GET['m'], array( 'badsite', 'badslug', 'hostbad', 'hostfail' ), true ) ? 'error' : 'success' ) . '"><p>' . esc_html( $msg ) . '</p></div>';
	echo '<h2>Checklist</h2><ul>';
	foreach ( cbv_checks() as $c ) echo '<li><span class="dashicons dashicons-' . ( 1 === $c[0] ? 'yes-alt' : ( 2 === $c[0] ? 'clock' : 'warning' ) ) . '" style="color:' . ( 1 === $c[0] ? '#1c7c3c' : ( 2 === $c[0] ? '#8a5300' : '#b3261e' ) ) . '"></span> ' . wp_kses_post( $c[1] ) . '</li>';
	echo '</ul>';
	if ( $o['geo'] && ( ! is_file( cbv_geo_file( 'city' ) ) || ! is_file( cbv_geo_file( 'asn' ) ) ) ) { $form( 'geo' ); echo '<button class="button">Download the city and provider files now</button></form>'; }

	echo '<h2 style="margin-top:28px">Your sites</h2>';
	foreach ( $sites as $k => $s ) {
		echo '<div class="card" style="max-width:none;margin-top:10px"><h3 style="margin:.4em 0">' . esc_html( $s['name'] ) . ( $s['name'] !== cbv_bare( $s['host'] ) ? ' <small style="font-weight:400;color:#646970">' . esc_html( $s['host'] ) . '</small>' : '' ) . '</h3>';
		if ( $k === $own ) echo '<p>' . ( $o['auto'] ? 'This website. The tracker is put on its pages for you.' : 'This website. Automatic recording is off (below), so its pages need this tag:' ) . '</p>';
		else echo '<p>Paste this before <code>&lt;/body&gt;</code> on every page of ' . esc_html( $s['host'] ) . ' (in the footer template, or a “footer code” box):</p>';
		if ( $k !== $own || ! $o['auto'] ) echo '<textarea readonly rows="4" class="large-text code" onclick="this.select()">' . esc_textarea( cbv_tag( $k ) ) . '</textarea>';
		$form( 'remove' );
		echo '<input type="hidden" name="site" value="' . esc_attr( $k ) . '"><p><button class="button-link-delete button-link" onclick="return confirm(' . esc_attr( wp_json_encode( 'Remove ' . $s['host'] . ' and delete everything recorded for it?' ) ) . ')">Remove this site and its records</button></p></form></div>';
	}
	$form( 'add' );
	echo '<p style="margin-top:14px"><b>Add another site</b><br><input name="address" class="regular-text" placeholder="www.example.org" required> <input name="name" placeholder="Name (optional)"> <button class="button button-primary">Add site</button></p></form>';

	echo '<h2 style="margin-top:28px">What is recorded</h2>';
	$form( 'save' );
	$chk( 'auto', 'Record this WordPress site (the tracker is added to its pages)' );
	$chk( 'staff', 'Leave out signed-in staff (anyone who can write posts)' );
	$chk( 'gpc', 'Leave out visitors whose browser asks not to be tracked (Global Privacy Control)' );
	$chk( 'replay', 'Session replays' );
	$chk( 'heat', 'Heatmaps (clicks and how far people scroll)' );
	echo '<p><label>What replays show of forms<br><select name="inputs">';
	foreach ( array( 'hide' => 'Nothing that is typed (recommended)', 'show' => 'What is typed, but never passwords', 'strict' => 'Hide all text on the page' ) as $v => $t ) echo '<option value="' . $v . '"' . selected( $o['inputs'], $v, false ) . '>' . esc_html( $t ) . '</option>';
	echo '</select></label></p><p><label>Never record these parts of a page (CSS selector, optional)<br><input name="block" class="regular-text code" value="' . esc_attr( $o['block'] ) . '" placeholder=".private, #member-list"></label></p>';
	echo '<p><label>Keep recordings for <input type="number" name="keep" min="1" max="365" value="' . (int) $o['keep'] . '" style="width:70px"> days</label></p>';
	$chk( 'geo', 'Look up city and internet provider (files from <a href="https://db-ip.com" target="_blank" rel="noopener">DB-IP</a>, kept on this server; nothing about visitors is sent out)' );
	echo '<p><label>Never record these IP addresses (one per line)<br><textarea name="skip_ips" rows="3" class="regular-text code">' . esc_textarea( implode( "\n", $o['skip_ips'] ) ) . '</textarea></label><br><span class="description">Yours right now: ' . esc_html( cbv_ip_real() ) . '</span></p>';
	echo '<p><label>Leave visits from these places out of the lists and notifications (country codes or cities, with commas)<br><input name="skip_places" class="regular-text" value="' . esc_attr( implode( ', ', $o['skip_places'] ) ) . '" placeholder="CN, Ashburn"></label><br><span class="description">For places that only send you bots. They still count in the totals.</span></p>';
	echo '<h2 style="margin-top:28px">The app</h2><p><label>Address: ' . esc_html( home_url( '/' ) ) . '<input name="slug" value="' . esc_attr( CBV_SLUG ) . '" style="width:140px"></label><br><span class="description">Changing it stops links you already shared, and the app has to be installed again.</span></p>';
	$chk( 'editors', 'Editors may open Chabad Stats too (administrators always can)' );
	$chk( 'wipe', 'Delete everything recorded if this plugin is ever deleted' );
	echo '<p><button class="button button-primary">Save</button></p></form>';
	cbv_app_host_form( $form );
	echo '<h2 style="margin-top:28px">Tell your visitors</h2><p>Say in your privacy policy that visits are recorded. Suggested wording is in <a href="' . esc_url( admin_url( 'options-privacy.php?tab=policyguide' ) ) . '">Settings → Privacy → Policy Guide</a>. Some places require consent before recording; if yours does, switch off automatic recording and let your consent tool load the tag.</p></div>';
}

add_action( 'admin_init', function () {
	if ( function_exists( 'wp_add_privacy_policy_content' ) ) wp_add_privacy_policy_content( 'Chabad Stats', '<p>We keep our own records of visits to this website: the pages viewed, the link that brought you here, your device and browser, your IP address and the city it points to. ' . ( cbv_opt( 'replay' ) ? 'We may also record how a page is used (scrolling, clicks and movements) so we can improve it. ' : '' ) . 'These records are kept on our own server and are not sold or given to advertisers.</p>' );
} );
