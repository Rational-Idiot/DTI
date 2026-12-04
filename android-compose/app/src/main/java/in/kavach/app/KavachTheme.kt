package `in`.kavach.app

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/** Visual tokens synchronized with DESIGN.md. */
object KavachTokens {
    val Canvas = Color(0xFFF5F7FA)
    val Surface = Color(0xFFFFFFFF)
    val TextPrimary = Color(0xFF172B3A)
    val TextMuted = Color(0xFF526170)
    val Border = Color(0xFFDEE4EB)
    val ControlBorder = Color(0xFF7D8B99)

    val Accent = Color(0xFF0F625B)
    val AccentHover = Color(0xFF0B4D47)
    val AccentSoft = Color(0xFFE9F3F1)
    val FocusRing = Color(0xFF2563EB)

    val Success = Color(0xFF21643C)
    val SuccessSoft = Color(0xFFEDF7F0)
    val Warning = Color(0xFF8A4B0F)
    val WarningSoft = Color(0xFFFFF5E7)
    val Danger = Color(0xFFA33036)
    val DangerSoft = Color(0xFFFFF1F2)
    val Info = Color(0xFF245D9C)
    val InfoSoft = Color(0xFFEEF5FD)
    val NeutralSoft = Color(0xFFEEF1F5)

    val Feature = Color(0xFF123F3C)
    val FeatureText = Color(0xFFFFFFFF)
    val FeatureMuted = Color(0xFFDDEDE9)
    val FeatureDivider = Color(0xFF527C75)

    val SetupSurface = Color(0xFFDBEFE9)
    val GuideLavender = Color(0xFFEEEAFB)
    val GuideSand = Color(0xFFFFF2D6)

    val Space1 = 4.dp
    val Space2 = 8.dp
    val Space3 = 12.dp
    val Space4 = 16.dp
    val Space5 = 20.dp
    val Space6 = 24.dp
    val Space8 = 32.dp
    val MinTouchTarget = 48.dp
}

private val KavachColorScheme = lightColorScheme(
    primary = KavachTokens.Accent,
    onPrimary = Color.White,
    primaryContainer = KavachTokens.AccentSoft,
    onPrimaryContainer = KavachTokens.Feature,
    secondary = KavachTokens.Info,
    onSecondary = Color.White,
    secondaryContainer = KavachTokens.SetupSurface,
    onSecondaryContainer = KavachTokens.Feature,
    background = KavachTokens.Canvas,
    onBackground = KavachTokens.TextPrimary,
    surface = KavachTokens.Surface,
    onSurface = KavachTokens.TextPrimary,
    surfaceVariant = KavachTokens.NeutralSoft,
    onSurfaceVariant = KavachTokens.TextMuted,
    outline = KavachTokens.ControlBorder,
    outlineVariant = KavachTokens.Border,
    error = KavachTokens.Danger,
    onError = Color.White,
    errorContainer = KavachTokens.DangerSoft,
    onErrorContainer = KavachTokens.Danger
)

private val KavachTypography = Typography(
    headlineMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 26.sp,
        lineHeight = 34.sp,
        letterSpacing = (-0.5).sp
    ),
    titleLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 20.sp,
        lineHeight = 28.sp
    ),
    titleMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 16.sp,
        lineHeight = 24.sp
    ),
    bodyLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 16.sp,
        lineHeight = 24.sp
    ),
    bodyMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 14.sp,
        lineHeight = 20.sp
    ),
    labelLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 14.sp,
        lineHeight = 20.sp
    )
)

private val KavachShapes = Shapes(
    small = RoundedCornerShape(8.dp),
    medium = RoundedCornerShape(12.dp),
    large = RoundedCornerShape(16.dp)
)

@Composable
fun KavachTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = KavachColorScheme,
        typography = KavachTypography,
        shapes = KavachShapes,
        content = content
    )
}

