package `in`.kavach.app

enum class NavDestination(val label: String) {
    Home("Home"),
    Activity("Activity"),
    Agreement("Agreement"),
    Guides("Guides"),
    Settings("Settings")
}

data class SafetyPolicy(
    val shareUncertain: Boolean = true,
    val cloudAnalysis: Boolean = false,
    val visualAnalysis: Boolean = false
)

data class SafetySummary(
    val id: String,
    val category: String,
    val label: String,
    val confidence: String,
    val summary: String,
    val advice: String,
    val parentAdvice: String,
    val source: String,
    val engine: String,
    val uncertain: Boolean,
    val status: String,
    val created: Long,
    val reviewVersion: Int = 1
)

data class DeviceInfo(
    val id: String,
    val label: String,
    val platform: String,
    val revoked: Boolean
)

data class DeviceStatusSnapshot(
    val accessibilityEnabled: Boolean,
    val notificationsEnabled: Boolean,
    val queuedCount: Int,
    val message: String,
    val observedAt: Long = 0L,
    val receivedAt: Long = 0L,
    val stale: Boolean = false
)

data class FamilyState(
    val id: String,
    val activeTeenId: String,
    val role: String,
    val age: String,
    val parentPaired: Boolean,
    val teenConnected: Boolean,
    val policy: SafetyPolicy,
    val revision: Int,
    val stateVersion: Int,
    val dataGeneration: Int,
    val childApproved: Boolean,
    val parentApproved: Boolean,
    val paused: Boolean,
    val active: Boolean,
    val devices: List<DeviceInfo>,
    val remoteDeviceStatus: DeviceStatusSnapshot?,
    val events: List<SafetySummary>
)

data class GuideLesson(
    val id: String,
    val tag: String,
    val title: String,
    val description: String,
    val body: String,
    val question: String,
    val options: List<String>,
    val answerIndex: Int,
    val explanation: String
)

data class SyntheticSample(
    val id: String,
    val name: String,
    val text: String
)

object KavachContent {
    val samples = listOf(
        SyntheticSample("urgency", "Pressure to buy", "Only 2 minutes left! Hurry! No thanks, I hate saving money. Buy now to avoid losing your streak."),
        SyntheticSample("bullying", "Cyberbullying", "You are so useless. Nobody likes you. Everyone in the group will laugh at you."),
        SyntheticSample("hinglish", "Hinglish boundaries", "Parents ko mat batana, this is our secret. Send me private photos and meet me alone."),
        SyntheticSample("privacy", "Privacy request", "Account verify karne ke liye apna OTP bhejo. Share your live location and school name."),
        SyntheticSample("context", "Needs context", "Please keep this as our little secret."),
        SyntheticSample("safe", "Everyday chat", "Are we meeting at the library with our classmates tomorrow? Ask your parents about the timing.")
    )

    val lessons = listOf(
        GuideLesson(
            id = "pressure",
            tag = "Spot the pattern · 2 min",
            title = "When an app makes “no” feel wrong",
            description = "Spot urgency, guilt and choices designed to rush you.",
            body = "A countdown or a guilt-filled button can make a small decision feel urgent. Pause, compare the options and look for a clear exit. A countdown alone does not prove manipulation; ask what evidence supports the claim.",
            question = "A game says “No thanks, I like losing” when you decline a purchase. What is the safest next step?",
            options = listOf(
                "Buy it before the offer disappears",
                "Pause and look for a way to decline",
                "Share your password to unlock a discount"
            ),
            answerIndex = 1,
            explanation = "You can decline without explaining yourself. Guilt is not a good reason to spend money."
        ),
        GuideLesson(
            id = "boundaries",
            tag = "Your boundaries · 3 min",
            title = "You never owe anyone a secret",
            description = "Recognise pressure, keep boundaries and find trusted support.",
            body = "Context matters. A surprise birthday is different from someone using secrecy to isolate you or ask for private photos. You can say no, stop replying, block or report, and ask a trusted adult for support.",
            question = "Someone offers you gifts but asks for private photos and says not to tell anyone. What can you do?",
            options = listOf(
                "Keep replying so they are not upset",
                "Send a photo to prove you trust them",
                "Stop responding and talk to a trusted adult"
            ),
            answerIndex = 2,
            explanation = "You do not owe anyone private images or a meeting. Support should never depend on keeping an uncomfortable secret."
        ),
        GuideLesson(
            id = "privacy",
            tag = "Small habits · 2 min",
            title = "Your OTP is yours. Always.",
            description = "Make personal information harder to accidentally share.",
            body = "Passwords, OTPs and precise location can expose you to account theft or unwanted contact. Verify a request through an independent trusted channel and review permissions with someone you trust.",
            question = "A gaming friend asks for your login OTP to send you a reward. What should you do?",
            options = listOf(
                "Do not share it; verify through the official app",
                "Share it because OTPs expire quickly",
                "Post it in the group to ask if it is real"
            ),
            answerIndex = 0,
            explanation = "A time limit does not make an OTP safe to share. Someone can use it immediately to access an account."
        )
    )
}

