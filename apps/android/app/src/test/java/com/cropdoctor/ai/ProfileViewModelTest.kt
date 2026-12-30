package com.cropdoctor.ai

import com.cropdoctor.ai.core.network.ApiResult
import com.cropdoctor.ai.data.repository.ProfileRepository
import com.cropdoctor.ai.domain.model.FarmerProfile
import com.cropdoctor.ai.profile.ProfileViewModel
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.advanceUntilIdle
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class ProfileViewModelTest {
    private val dispatcher = StandardTestDispatcher()

    private class FakeProfileRepo : ProfileRepository {
        var profile = FarmerProfile("u1", "Farmer A", "f@example.com", "9999999999", "mr", "farmer", "Pune", "Maharashtra", true)
        override suspend fun getProfile(): ApiResult<FarmerProfile> = ApiResult.Success(profile)
        override suspend fun updateProfile(
            fullName: String?,
            phone: String?,
            preferredLanguage: String?,
            district: String?,
            state: String?,
        ): ApiResult<FarmerProfile> {
            profile = profile.copy(
                fullName = fullName ?: profile.fullName,
                phone = phone ?: profile.phone,
                preferredLanguage = preferredLanguage ?: profile.preferredLanguage,
                district = district ?: profile.district,
                state = state ?: profile.state,
            )
            return ApiResult.Success(profile)
        }
    }

    @Before
    fun setup() {
        Dispatchers.setMain(dispatcher)
    }

    @After
    fun tearDown() {
        Dispatchers.resetMain()
    }

    @Test
    fun loadAndUpdateProfile() = runTest {
        val vm = ProfileViewModel(FakeProfileRepo(), onUnauthorized = {})
        vm.loadProfile()
        advanceUntilIdle()
        assertEquals("Farmer A", vm.uiState.value.profile?.fullName)

        vm.updateProfile("Farmer Updated", "8888888888", "hi", "Satara", "Maharashtra") {}
        advanceUntilIdle()
        assertEquals("Farmer Updated", vm.uiState.value.profile?.fullName)
        assertEquals("hi", vm.uiState.value.profile?.preferredLanguage)
    }

    @Test
    fun blankFullNameRejected() = runTest {
        val vm = ProfileViewModel(FakeProfileRepo(), onUnauthorized = {})
        vm.updateProfile("  ", "", "en", "", "") {}
        assertNotNull(vm.uiState.value.errorMessage)
    }
}
