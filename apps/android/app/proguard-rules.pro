# CropDoctor AI — Targeted R8 / ProGuard Rules

# Preserve generic signatures and annotations for Retrofit & Gson
-keepattributes Signature, *Annotation*, EnclosingMethod, InnerClasses

# Keep Retrofit service interfaces and HTTP annotations
-keep interface com.cropdoctor.ai.data.remote.** { *; }

# Keep Gson DTOs and domain models serialized via reflection
-keep class com.cropdoctor.ai.data.remote.** { *; }
-keepclassmembers,allowobfuscation class * {
    @com.google.gson.annotations.SerializedName <fields>;
}

# Keep Room entities and DAOs
-keep class com.cropdoctor.ai.data.local.** { *; }

# Keep OkHttp / Retrofit runtime optional references silent
-dontwarn okhttp3.**
-dontwarn retrofit2.**
-dontwarn okio.**
