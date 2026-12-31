package com.cropdoctor.ai.data.remote

import com.cropdoctor.ai.domain.model.*
import okhttp3.MultipartBody
import okhttp3.RequestBody
import retrofit2.Response
import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.HTTP
import retrofit2.http.Header
import retrofit2.http.Multipart
import retrofit2.http.PATCH
import retrofit2.http.POST
import retrofit2.http.PUT
import retrofit2.http.Part
import retrofit2.http.Path
import retrofit2.http.Query

interface SupabaseAuthApi {
    @POST("auth/v1/token?grant_type=password")
    suspend fun signInWithPassword(
        @Header("apikey") apiKey: String,
        @Body body: SupabaseSignInRequest,
    ): SupabaseTokenResponse

    @POST("auth/v1/signup")
    suspend fun signUp(
        @Header("apikey") apiKey: String,
        @Body body: SupabaseSignUpRequest,
    ): SupabaseTokenResponse

    @POST("auth/v1/token?grant_type=refresh_token")
    suspend fun refreshSession(
        @Header("apikey") apiKey: String,
        @Body body: SupabaseRefreshRequest,
    ): SupabaseTokenResponse

    @POST("auth/v1/recover")
    suspend fun sendPasswordRecovery(
        @Header("apikey") apiKey: String,
        @Body body: SupabaseRecoverRequest,
    ): Response<Unit>

    @POST("auth/v1/resend")
    suspend fun resendConfirmation(
        @Header("apikey") apiKey: String,
        @Body body: SupabaseResendRequest,
    ): Response<Unit>

    @POST("auth/v1/verify")
    suspend fun verifyOtp(
        @Header("apikey") apiKey: String,
        @Body body: SupabaseVerifyOtpRequest,
    ): SupabaseTokenResponse

    @PUT("auth/v1/user")
    suspend fun updatePassword(
        @Header("apikey") apiKey: String,
        @Header("Authorization") bearerToken: String,
        @Body body: SupabaseUpdatePasswordRequest,
    ): SupabaseUserDto

    @GET("auth/v1/user")
    suspend fun getUser(
        @Header("apikey") apiKey: String,
        @Header("Authorization") bearerToken: String,
    ): SupabaseUserDto

    @POST("auth/v1/logout")
    suspend fun logout(
        @Header("apikey") apiKey: String,
        @Header("Authorization") bearerToken: String,
    ): Response<Unit>
}

interface CropDoctorApi {
    // Health
    @GET("health")
    suspend fun getHealth(): HealthDto

    // Authentication & Profile
    @GET("auth/me")
    suspend fun getAuthMe(): AuthMeDto

    @GET("auth/me")
    suspend fun getAuthMeWithToken(@Header("Authorization") bearerToken: String): AuthMeDto

    @POST("auth/android/send-otp")
    suspend fun sendAndroidOtp(@Body body: AndroidSendOtpRequest): Response<Unit>

    @POST("auth/android/verify-otp")
    suspend fun verifyAndroidOtp(@Body body: AndroidVerifyOtpRequest): AndroidVerifyOtpResponse

    @GET("profile")
    suspend fun getProfile(): ProfileDto

    @PUT("profile")
    suspend fun updateProfile(@Body body: ProfileUpdateRequest): ProfileDto

    // Farms
    @GET("farms")
    suspend fun listFarms(): List<FarmDto>

    @POST("farms")
    suspend fun createFarm(@Body body: FarmWriteRequest): FarmDto

    @GET("farms/{farm_id}")
    suspend fun getFarm(@Path("farm_id") farmId: String): FarmDto

    @PUT("farms/{farm_id}")
    suspend fun updateFarm(@Path("farm_id") farmId: String, @Body body: FarmWriteRequest): FarmDto

    @DELETE("farms/{farm_id}")
    suspend fun deleteFarm(@Path("farm_id") farmId: String): Response<Unit>

    // Plots
    @GET("farms/{farm_id}/plots")
    suspend fun listPlots(@Path("farm_id") farmId: String): List<PlotDto>

    @POST("farms/{farm_id}/plots")
    suspend fun createPlot(@Path("farm_id") farmId: String, @Body body: PlotWriteRequest): PlotDto

    @PUT("plots/{plot_id}")
    suspend fun updatePlot(@Path("plot_id") plotId: String, @Body body: PlotWriteRequest): PlotDto

    @DELETE("plots/{plot_id}")
    suspend fun deletePlot(@Path("plot_id") plotId: String): Response<Unit>

    // Crops
    @GET("plots/{plot_id}/crops")
    suspend fun listCrops(@Path("plot_id") plotId: String): List<CropDto>

    @POST("plots/{plot_id}/crops")
    suspend fun createCrop(@Path("plot_id") plotId: String, @Body body: CropWriteRequest): CropDto

    @PUT("crops/{crop_id}")
    suspend fun updateCrop(@Path("crop_id") cropId: String, @Body body: CropWriteRequest): CropDto

    @DELETE("crops/{crop_id}")
    suspend fun deleteCrop(@Path("crop_id") cropId: String): Response<Unit>

    // AI Crop Scans
    @Multipart
    @POST("scans/analyze")
    suspend fun analyzeScan(
        @Part image: MultipartBody.Part,
        @Part("farm_id") farmId: RequestBody,
        @Part("plot_id") plotId: RequestBody? = null,
        @Part("crop_id") cropId: RequestBody? = null,
        @Part("client_record_id") clientRecordId: RequestBody? = null,
        @Part("farmer_notes") farmerNotes: RequestBody? = null,
        @Part("language") language: RequestBody? = null,
    ): ScanReportDto

    @GET("scans")
    suspend fun listScans(
        @Query("farm_id") farmId: String? = null,
        @Query("plot_id") plotId: String? = null,
        @Query("crop_id") cropId: String? = null,
        @Query("language") language: String = "en",
    ): List<ScanReportDto>

    @GET("scans/{scan_id}")
    suspend fun getScan(
        @Path("scan_id") scanId: String,
        @Query("language") language: String = "en",
    ): ScanReportDto

    @PATCH("scans/{scan_id}/checklist")
    suspend fun updateScanChecklist(
        @Path("scan_id") scanId: String,
        @Body body: ChecklistUpdateRequest,
    ): ChecklistUpdateResponseDto

    @POST("scans/{scan_id}/chat")
    suspend fun sendScanChatMessage(
        @Path("scan_id") scanId: String,
        @Body body: ScanChatRequest,
    ): ScanChatResponseDto

    @POST("scans/{scan_id}/share")
    suspend fun createScanShareLink(
        @Path("scan_id") scanId: String,
        @Body body: ScanShareRequest,
    ): ScanShareResponseDto

    @DELETE("scans/{scan_id}/share")
    suspend fun revokeScanShareLink(
        @Path("scan_id") scanId: String,
    ): Response<Unit>

    @POST("scans/{scan_id}/feedback")
    suspend fun submitScanFeedback(
        @Path("scan_id") scanId: String,
        @Body body: ScanFeedbackRequest,
    ): Response<Unit>

    // Phase 5: Reports & Timeline
    @GET("reports/overview")
    suspend fun getReportsOverview(
        @Query("date_from") dateFrom: String? = null,
        @Query("date_to") dateTo: String? = null,
    ): ReportsOverviewDto

    @GET("reports/crop-health/{crop_id}")
    suspend fun getCropHealthTimeline(@Path("crop_id") cropId: String): CropHealthTimelineDto

    // Phase 5: Reviewed Advisories
    @GET("advisories")
    suspend fun listAdvisories(
        @Query("language") language: String = "en",
        @Query("crop_name") cropName: String? = null,
    ): List<AdvisoryItemDto>

    // Phase 5: Follow-ups
    @GET("follow-ups")
    suspend fun listFollowUps(@Query("crop_id") cropId: String? = null): List<FollowUpDto>

    @POST("follow-ups")
    suspend fun createFollowUp(@Body body: FollowUpCreateRequest): FollowUpDto

    @PUT("follow-ups/{id}")
    suspend fun updateFollowUp(@Path("id") id: String, @Body body: FollowUpUpdateRequest): FollowUpDto

    @DELETE("follow-ups/{id}")
    suspend fun deleteFollowUp(@Path("id") id: String): Response<Unit>

    // Phase 5: Farm Diary
    @GET("diary")
    suspend fun listDiary(@Query("farm_id") farmId: String? = null): List<DiaryDto>

    @POST("diary")
    suspend fun createDiary(@Body body: DiaryCreateRequest): DiaryDto

    @PUT("diary/{id}")
    suspend fun updateDiary(@Path("id") id: String, @Body body: DiaryUpdateRequest): DiaryDto

    @DELETE("diary/{id}")
    suspend fun deleteDiary(@Path("id") id: String): Response<Unit>

    // Phase 5: Expenses
    @GET("expenses")
    suspend fun listExpenses(@Query("farm_id") farmId: String? = null): List<ExpenseDto>

    @POST("expenses")
    suspend fun createExpense(@Body body: ExpenseCreateRequest): ExpenseDto

    @PUT("expenses/{id}")
    suspend fun updateExpense(@Path("id") id: String, @Body body: ExpenseUpdateRequest): ExpenseDto

    @DELETE("expenses/{id}")
    suspend fun deleteExpense(@Path("id") id: String): Response<Unit>

    // Phase 12: Smart Farming & Weather Intelligence
    @GET("intelligence/overview")
    suspend fun getIntelligenceOverview(@Query("farm_id") farmId: String? = null): IntelligenceOverviewDto

    // Phase 13: Financial Intelligence & Farm Calendar
    @GET("finance/summary")
    suspend fun getFinanceSummary(
        @Query("date_from") dateFrom: String? = null,
        @Query("date_to") dateTo: String? = null,
    ): FinanceSummaryDto

    @GET("calendar")
    suspend fun getCalendarEvents(
        @Query("date_from") dateFrom: String? = null,
        @Query("date_to") dateTo: String? = null,
    ): CalendarResponseDto

    // Push Notifications: Device Registration & Preferences
    @POST("notifications/device-token")
    suspend fun registerDeviceToken(@Body body: DeviceTokenRequest): Response<Unit>

    @HTTP(method = "DELETE", path = "notifications/device-token", hasBody = true)
    suspend fun deactivateDeviceToken(@Body body: DeviceTokenDeactivateRequest): Response<Unit>

    @GET("notifications/preferences")
    suspend fun getNotificationPreferences(): NotificationPreferencesDto

    @PUT("notifications/preferences")
    suspend fun updateNotificationPreferences(
        @Body body: NotificationPreferencesPatchRequest,
    ): NotificationPreferencesDto
}
