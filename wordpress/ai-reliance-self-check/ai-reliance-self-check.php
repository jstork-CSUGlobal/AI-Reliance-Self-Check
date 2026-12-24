<?php
/**
 * Plugin Name: AI-Reliance Self-Check
 * Description: Embeds the AI-Reliance Self-Check web app with [ai_reliance_check]. The frame grows to fit its content.
 * Version: 1.0.0
 * Author: Jordan Stork
 * License: AGPL-3.0-or-later
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

const ARSC_DEFAULT_SRC = 'https://jstork-csuglobal.github.io/AI-Reliance-Self-Check/';

function arsc_shortcode( $atts ) {
	$atts = shortcode_atts(
		array(
			'src'    => ARSC_DEFAULT_SRC,
			'height' => '1600',
			'audio'  => '',
		),
		$atts,
		'ai_reliance_check'
	);

	$src = $atts['src'];
	if ( '' !== $atts['audio'] ) {
		$src = add_query_arg( 'audio', rawurlencode( $atts['audio'] ), $src );
	}
	$id     = 'arsc-' . wp_unique_id();
	$origin = wp_parse_url( $src, PHP_URL_SCHEME ) . '://' . wp_parse_url( $src, PHP_URL_HOST );

	ob_start();
	?>
	<iframe id="<?php echo esc_attr( $id ); ?>" src="<?php echo esc_url( $src ); ?>"
		title="AI-Reliance Self-Check" loading="lazy"
		style="width:100%;border:0;display:block;height:<?php echo (int) $atts['height']; ?>px"></iframe>
	<script>
	(function () {
		var f = document.getElementById(<?php echo wp_json_encode( $id ); ?>);
		var origin = <?php echo wp_json_encode( $origin ); ?>;
		window.addEventListener('message', function (e) {
			if (e.origin !== origin || e.source !== f.contentWindow) return;
			if (e.data && e.data.type === 'arsc-height') f.style.height = Math.ceil(e.data.height) + 'px';
		});
	})();
	</script>
	<?php
	return ob_get_clean();
}
add_shortcode( 'ai_reliance_check', 'arsc_shortcode' );
