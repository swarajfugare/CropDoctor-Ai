package com.cropdoctor.ai.navigation

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Agriculture
import androidx.compose.material.icons.rounded.Assessment
import androidx.compose.material.icons.rounded.CameraAlt
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.ui.unit.dp
import com.cropdoctor.ai.core.design.GreenPrimary
import com.cropdoctor.ai.core.design.LeafTint
import com.cropdoctor.ai.core.design.OutlineSoft
import com.cropdoctor.ai.core.design.SurfaceWhite
import com.cropdoctor.ai.core.design.TextSecondary
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.stringResource
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.cropdoctor.ai.R
import com.cropdoctor.ai.authentication.AuthViewModel
import com.cropdoctor.ai.authentication.ForgotPasswordScreen
import com.cropdoctor.ai.authentication.LoginScreen
import com.cropdoctor.ai.authentication.RegisterScreen
import com.cropdoctor.ai.authentication.SplashScreen
import com.cropdoctor.ai.authentication.VerifyEmailOtpScreen
import com.cropdoctor.ai.authentication.WelcomeScreen
import com.cropdoctor.ai.core.di.AppContainer
import com.cropdoctor.ai.dashboard.DashboardScreen
import com.cropdoctor.ai.domain.model.AppLanguage
import com.cropdoctor.ai.farm.FarmDetailScreen
import com.cropdoctor.ai.farm.FarmListScreen
import com.cropdoctor.ai.farm.FarmViewModel
import com.cropdoctor.ai.farm.PlotDetailScreen
import com.cropdoctor.ai.profile.ProfileScreen
import com.cropdoctor.ai.profile.ProfileViewModel
import com.cropdoctor.ai.reports.Phase5ViewModel
import com.cropdoctor.ai.reports.ReportsHubScreen
import com.cropdoctor.ai.scanner.ScanDetailScreen
import com.cropdoctor.ai.scanner.ScanScreen
import com.cropdoctor.ai.scanner.ScanViewModel

private sealed class AuthRoute(val route: String) {
    data object Welcome : AuthRoute("welcome")
    data object Login : AuthRoute("login")
    data object Register : AuthRoute("register")
    data object ForgotPassword : AuthRoute("forgot_password")
}

private sealed class MainTab(val route: String, val labelRes: Int, val icon: ImageVector) {
    data object Home : MainTab("home", R.string.nav_home, Icons.Rounded.Home)
    data object MyFarm : MainTab("my_farm", R.string.nav_my_farm, Icons.Rounded.Agriculture)
    data object Scan : MainTab("scan", R.string.nav_scan, Icons.Rounded.CameraAlt)
    data object Reports : MainTab("reports", R.string.nav_reports, Icons.Rounded.Assessment)
    data object Profile : MainTab("profile", R.string.nav_profile, Icons.Rounded.Person)
}

private val MAIN_TABS = listOf(MainTab.Home, MainTab.MyFarm, MainTab.Scan, MainTab.Reports, MainTab.Profile)

@Composable
fun CropDoctorNavRoot(container: AppContainer) {
    val authViewModel = remember { AuthViewModel(container.authRepository) }
    val authState by authViewModel.uiState.collectAsState()
    var selectedLanguage by remember { mutableStateOf(container.languageManager.getSelectedLanguage()) }

    val onSelectLanguage: (AppLanguage) -> Unit = { lang ->
        selectedLanguage = lang
        container.languageManager.setLanguage(lang)
    }

    if (authState.isCheckingSession) {
        SplashScreen()
        return
    }

    val session = authState.session
    if (session == null) {
        val pendingEmail = authState.confirmationPendingEmail
        if (pendingEmail != null) {
            VerifyEmailOtpScreen(
                email = pendingEmail,
                uiState = authState,
                onVerifyOtp = { otp -> authViewModel.verifySignupOtp(pendingEmail, otp) },
                onResendOtp = { authViewModel.resendConfirmation(pendingEmail) },
                onBackToSignup = { authViewModel.cancelPendingVerification() },
            )
            return
        }
        val navController = rememberNavController()
        NavHost(navController = navController, startDestination = AuthRoute.Welcome.route) {
            composable(AuthRoute.Welcome.route) {
                WelcomeScreen(
                    selectedLanguage = selectedLanguage,
                    onLanguageSelected = onSelectLanguage,
                    onNavigateLogin = {
                        authViewModel.clearMessages()
                        navController.navigate(AuthRoute.Login.route)
                    },
                    onNavigateRegister = {
                        authViewModel.clearMessages()
                        navController.navigate(AuthRoute.Register.route)
                    },
                )
            }
            composable(AuthRoute.Login.route) {
                LoginScreen(
                    uiState = authState,
                    onLogin = { email, password -> authViewModel.signIn(email, password) },
                    onNavigateRegister = {
                        authViewModel.clearMessages()
                        navController.navigate(AuthRoute.Register.route)
                    },
                    onNavigateForgotPassword = {
                        authViewModel.clearMessages()
                        navController.navigate(AuthRoute.ForgotPassword.route)
                    },
                )
            }
            composable(AuthRoute.Register.route) {
                RegisterScreen(
                    uiState = authState,
                    onRegister = { name, email, mobile, pass, confirm ->
                        authViewModel.register(name, email, mobile, pass, confirm, selectedLanguage.code)
                    },
                    onNavigateLogin = {
                        authViewModel.clearMessages()
                        navController.popBackStack()
                    },
                    onNavigateForgotPassword = {
                        authViewModel.clearMessages()
                        navController.navigate(AuthRoute.ForgotPassword.route)
                    },
                )
            }
            composable(AuthRoute.ForgotPassword.route) {
                ForgotPasswordScreen(
                    uiState = authState,
                    onSendReset = { authViewModel.sendPasswordReset(it) },
                    onBackToLogin = {
                        authViewModel.clearMessages()
                        navController.popBackStack()
                    },
                )
            }
        }
    } else {
        val farmViewModel = remember(session.userId) {
            FarmViewModel(container.farmRepository, onUnauthorized = { authViewModel.onSessionExpired() })
        }
        val profileViewModel = remember(session.userId) {
            ProfileViewModel(container.profileRepository, onUnauthorized = { authViewModel.onSessionExpired() })
        }
        val scanViewModel = remember(session.userId) {
            ScanViewModel(container.scanRepository, onUnauthorized = { authViewModel.onSessionExpired() })
        }
        val phase5ViewModel = remember(session.userId) {
            Phase5ViewModel(container.phase5Repository, onUnauthorized = { authViewModel.onSessionExpired() })
        }
        val farmState by farmViewModel.uiState.collectAsState()
        val profileState by profileViewModel.uiState.collectAsState()
        val scanState by scanViewModel.uiState.collectAsState()
        val phase5State by phase5ViewModel.uiState.collectAsState()
        val isOnline by container.networkMonitor.isOnline.collectAsState()
        val healthStatus by container.serverHealthChecker.status.collectAsState()
        val scope = rememberCoroutineScope()

        LaunchedEffect(session.userId) {
            com.cropdoctor.ai.offline.SyncWorker.enqueue(container.contextApp)
            container.serverHealthChecker.checkHealth()
            farmViewModel.loadFarms(session.userId)
            profileViewModel.loadProfile()
            scanViewModel.loadScans(language = selectedLanguage.code)
            phase5ViewModel.loadAll(language = selectedLanguage.code)
            while (true) {
                delay(60_000L)
                if (isOnline) {
                    container.serverHealthChecker.checkHealth()
                }
            }
        }

        val navController = rememberNavController()
        val backStackEntry by navController.currentBackStackEntryAsState()
        val currentRoute = backStackEntry?.destination?.route

        Scaffold(
            bottomBar = {
                if (MAIN_TABS.any { it.route == currentRoute }) {
                    Column {
                        HorizontalDivider(thickness = 1.dp, color = OutlineSoft)
                        NavigationBar(
                            containerColor = SurfaceWhite,
                            tonalElevation = 0.dp,
                        ) {
                            MAIN_TABS.forEach { tab ->
                                NavigationBarItem(
                                    selected = currentRoute == tab.route,
                                    onClick = {
                                        navController.navigate(tab.route) {
                                            popUpTo(navController.graph.findStartDestination().id) { saveState = true }
                                            launchSingleTop = true
                                            restoreState = true
                                        }
                                    },
                                    icon = { Icon(tab.icon, contentDescription = stringResource(tab.labelRes)) },
                                    label = {
                                        Text(
                                            text = stringResource(tab.labelRes),
                                            maxLines = 2,
                                            overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis,
                                        )
                                    },
                                    colors = NavigationBarItemDefaults.colors(
                                        selectedIconColor = GreenPrimary,
                                        selectedTextColor = GreenPrimary,
                                        indicatorColor = LeafTint,
                                        unselectedIconColor = TextSecondary,
                                        unselectedTextColor = TextSecondary,
                                    ),
                                )
                            }
                        }
                    }
                }
            },
        ) { padding ->
            NavHost(
                navController = navController,
                startDestination = MainTab.Home.route,
                modifier = Modifier.padding(padding),
            ) {
                composable(MainTab.Home.route) {
                    DashboardScreen(
                        farmerName = profileState.profile?.fullName,
                        farmUiState = farmState,
                        scanState = scanState,
                        phase5State = phase5State,
                        isOnline = isOnline,
                        healthStatus = healthStatus,
                        onRetryHealth = {
                            scope.launch {
                                container.serverHealthChecker.checkHealth()
                                farmViewModel.loadFarms(session.userId)
                                phase5ViewModel.loadAll(language = selectedLanguage.code)
                            }
                        },
                        onAddFarm = { navController.navigate(MainTab.MyFarm.route) },
                        onOpenMyFarm = { navController.navigate(MainTab.MyFarm.route) },
                        onOpenScan = { navController.navigate(MainTab.Scan.route) },
                        onOpenReports = { navController.navigate(MainTab.Reports.route) },
                        onOpenProfile = { navController.navigate(MainTab.Profile.route) },
                        onOpenFarmDetail = { farm ->
                            farmViewModel.selectFarm(farm.id)
                            navController.navigate("farm_detail")
                        },
                        onOpenScanDetail = { report ->
                            scanViewModel.selectScan(report)
                            navController.navigate("scan_detail")
                        },
                    )
                }
                composable(MainTab.MyFarm.route) {
                    FarmListScreen(
                        uiState = farmState,
                        onRefresh = { farmViewModel.loadFarms(session.userId) },
                        onFarmClick = { farm ->
                            farmViewModel.selectFarm(farm.id)
                            navController.navigate("farm_detail")
                        },
                        onSaveFarm = { id, name, village, district, state, approx, area, unit, onDone ->
                            farmViewModel.saveFarm(
                                session.userId, id, name, village, district, state, approx, area, unit, onDone,
                            )
                        },
                        onDeleteFarm = { farmId, onDone ->
                            farmViewModel.deleteFarm(session.userId, farmId, onDone)
                        },
                    )
                }
                composable("farm_detail") {
                    FarmDetailScreen(
                        uiState = farmState,
                        onBack = { navController.popBackStack() },
                        onPlotClick = { plot ->
                            farmViewModel.selectPlot(plot)
                            navController.navigate("plot_detail")
                        },
                        onSavePlot = { plotId, name, area, unit, soil, irrigation, onDone ->
                            val farmId = farmState.selectedFarm?.id ?: return@FarmDetailScreen
                            farmViewModel.savePlot(farmId, plotId, name, area, unit, soil, irrigation, onDone)
                        },
                        onDeletePlot = { plotId, onDone ->
                            val farmId = farmState.selectedFarm?.id ?: return@FarmDetailScreen
                            farmViewModel.deletePlot(farmId, plotId, onDone)
                        },
                    )
                }
                composable("plot_detail") {
                    PlotDetailScreen(
                        uiState = farmState,
                        onBack = { navController.popBackStack() },
                        onSaveCrop = { cropId, name, variety, sowing, stage, status, onDone ->
                            val plotId = farmState.selectedPlot?.id ?: return@PlotDetailScreen
                            farmViewModel.saveCrop(plotId, cropId, name, variety, sowing, stage, status, onDone)
                        },
                        onDeleteCrop = { cropId ->
                            val plotId = farmState.selectedPlot?.id ?: return@PlotDetailScreen
                            farmViewModel.deleteCrop(plotId, cropId)
                        },
                    )
                }
                composable(MainTab.Scan.route) {
                    ScanScreen(
                        uiState = scanState,
                        farms = farmState.farms,
                        plots = farmState.plots,
                        crops = farmState.crops,
                        isOnline = isOnline,
                        pendingCount = farmState.pendingSyncCount,
                        languageCode = selectedLanguage.code,
                        onFarmSelected = { farmId -> farmViewModel.selectFarm(farmId) },
                        onPlotSelected = { plot -> farmViewModel.selectPlot(plot) },
                        onSelectImage = { scanViewModel.setSelectedImage(it) },
                        onAnalyze = { farmId, plotId, cropId, notes, lang, online ->
                            scanViewModel.analyzeSelectedImage(farmId, plotId, cropId, notes, lang, online)
                        },
                        onBack = { navController.popBackStack() },
                        onOpenReport = { report ->
                            scanViewModel.selectScan(report)
                            navController.navigate("scan_detail")
                        },
                    )
                }
                composable(MainTab.Reports.route) {
                    ReportsHubScreen(
                        uiState = phase5State,
                        scans = scanState.scans,
                        farms = farmState.farms,
                        onRefresh = {
                            scanViewModel.loadScans(language = selectedLanguage.code)
                            phase5ViewModel.loadAll(language = selectedLanguage.code)
                        },
                        onScanClick = { report ->
                            scanViewModel.selectScan(report)
                            navController.navigate("scan_detail")
                        },
                        onAddDiary = { fid, act, dt, notes, onDone -> phase5ViewModel.addDiary(fid, act, dt, notes, onDone) },
                        onDeleteDiary = { phase5ViewModel.deleteDiary(it) },
                        onAddExpense = { fid, cat, amt, dt, notes, onDone -> phase5ViewModel.addExpense(fid, cat, amt, dt, notes, onDone) },
                        onDeleteExpense = { phase5ViewModel.deleteExpense(it) },
                        onResolveFollowUp = { phase5ViewModel.markFollowUpResolved(it) },
                    )
                }
                composable("scan_detail") {
                    scanState.selectedScan?.let { report ->
                        com.cropdoctor.ai.scanner.ScanReportDetailScreen(
                            report = report,
                            languageCode = selectedLanguage.code,
                            isLoadingDetail = scanState.isLoadingReportDetail,
                            isSendingChat = scanState.isSendingChat,
                            isSharing = scanState.isSharing,
                            feedbackSubmitted = report.id in scanState.feedbackSubmittedForScanIds,
                            infoMessage = scanState.infoMessage,
                            errorMessage = scanState.errorMessage,
                            onBack = { navController.popBackStack() },
                            onEnsureLocalized = { id, lang -> scanViewModel.ensureScanLocalized(id, lang) },
                            onFeedback = { fbType -> scanViewModel.submitFeedback(report.id, fbType) },
                            onToggleChecklist = { itemId, completed ->
                                scanViewModel.toggleActionChecklist(report.id, itemId, completed)
                            },
                            onSendChat = { msg -> scanViewModel.sendChatMessage(report.id, msg, selectedLanguage.code) },
                            onCreateShare = { onReady ->
                                scanViewModel.generateShareLink(report.id, selectedLanguage.code) { res ->
                                    onReady(res?.shareUrl)
                                }
                            },
                            onRevokeShare = { scanViewModel.revokeShareLink(report.id) },
                        )
                    }
                }
                composable(MainTab.Profile.route) {
                    ProfileScreen(
                        uiState = profileState,
                        emailFallback = session.email,
                        selectedLanguage = selectedLanguage,
                        onLanguageSelected = onSelectLanguage,
                        onRefresh = { profileViewModel.loadProfile() },
                        onSaveProfile = { name, phone, lang, district, state, onSuccess ->
                            profileViewModel.updateProfile(name, phone, lang, district, state, onSuccess)
                        },
                        onLogout = { authViewModel.logout() },
                    )
                }
            }
        }
    }
}
