package com.cropdoctor.ai.data.local

import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.RoomDatabase
import androidx.room.migration.Migration
import androidx.sqlite.db.SupportSQLiteDatabase
import kotlinx.coroutines.flow.Flow

@Entity(tableName = "farms")
data class FarmEntity(
    @PrimaryKey val id: String,
    val ownerId: String,
    val name: String,
    val village: String?,
    val district: String?,
    val state: String?,
    val approximateLocation: String?,
    val area: Double?,
    val areaUnit: String,
    val syncStatus: String = "SYNCED",
    val updatedAtMillis: Long = System.currentTimeMillis(),
)

@Entity(tableName = "plots")
data class PlotEntity(
    @PrimaryKey val id: String,
    val farmId: String,
    val ownerId: String,
    val name: String,
    val area: Double?,
    val areaUnit: String,
    val soilType: String?,
    val irrigationType: String?,
    val syncStatus: String = "SYNCED",
    val updatedAtMillis: Long = System.currentTimeMillis(),
)

@Entity(tableName = "crops")
data class CropEntity(
    @PrimaryKey val id: String,
    val plotId: String,
    val ownerId: String,
    val cropName: String,
    val variety: String?,
    val sowingDate: String?,
    val currentStage: String?,
    val status: String,
    val syncStatus: String = "SYNCED",
    val updatedAtMillis: Long = System.currentTimeMillis(),
)

@Entity(tableName = "local_diary")
data class DiaryEntity(
    @PrimaryKey val localId: String,
    val serverId: String? = null,
    val clientRecordId: String,
    val farmId: String,
    val plotId: String? = null,
    val cropId: String? = null,
    val activityType: String,
    val notes: String? = null,
    val activityDate: String,
    val syncStatus: String = "PENDING_SYNC",
    val lastSyncError: String? = null,
    val updatedAtMillis: Long = System.currentTimeMillis(),
)

@Entity(tableName = "local_expenses")
data class ExpenseEntity(
    @PrimaryKey val localId: String,
    val serverId: String? = null,
    val clientRecordId: String,
    val farmId: String,
    val cropId: String? = null,
    val category: String,
    val amount: Double,
    val currency: String = "INR",
    val expenseDate: String,
    val notes: String? = null,
    val syncStatus: String = "PENDING_SYNC",
    val lastSyncError: String? = null,
    val updatedAtMillis: Long = System.currentTimeMillis(),
)

@Entity(tableName = "local_follow_ups")
data class FollowUpEntity(
    @PrimaryKey val localId: String,
    val serverId: String? = null,
    val clientRecordId: String,
    val cropId: String,
    val scanId: String? = null,
    val notes: String? = null,
    val observedStatus: String = "monitoring",
    val reminderDate: String? = null,
    val syncStatus: String = "PENDING_SYNC",
    val lastSyncError: String? = null,
    val updatedAtMillis: Long = System.currentTimeMillis(),
)

@Entity(tableName = "sync_queue")
data class SyncQueueEntity(
    @PrimaryKey val localRecordId: String,
    val recordType: String, // farm | plot | crop | scan_report | diary | expense | follow_up
    val operation: String,  // CREATE | UPDATE | DELETE
    val payloadJson: String,
    val status: String = "PENDING", // PENDING | SYNCING | SYNCED | FAILED | CONFLICT
    val retryCount: Int = 0,
    val lastError: String? = null,
    val createdAtMillis: Long = System.currentTimeMillis(),
)

@Dao
interface FarmDao {
    @Query("SELECT * FROM farms WHERE ownerId = :ownerId ORDER BY updatedAtMillis DESC")
    fun observeFarms(ownerId: String): Flow<List<FarmEntity>>

    @Query("SELECT * FROM farms WHERE ownerId = :ownerId ORDER BY updatedAtMillis DESC")
    suspend fun getFarms(ownerId: String): List<FarmEntity>

    @Query("SELECT * FROM farms WHERE id = :farmId LIMIT 1")
    suspend fun getFarmById(farmId: String): FarmEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAll(items: List<FarmEntity>)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(item: FarmEntity)

    @Query("DELETE FROM farms WHERE id = :farmId")
    suspend fun deleteById(farmId: String)

    @Query("DELETE FROM farms WHERE ownerId = :ownerId AND syncStatus = 'SYNCED'")
    suspend fun clearSyncedForOwner(ownerId: String)
}

@Dao
interface PlotDao {
    @Query("SELECT * FROM plots WHERE farmId = :farmId ORDER BY updatedAtMillis DESC")
    fun observePlotsForFarm(farmId: String): Flow<List<PlotEntity>>

    @Query("SELECT * FROM plots WHERE ownerId = :ownerId")
    suspend fun getPlotsForOwner(ownerId: String): List<PlotEntity>

    @Query("SELECT * FROM plots WHERE farmId = :farmId ORDER BY updatedAtMillis DESC")
    suspend fun getPlotsForFarm(farmId: String): List<PlotEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAll(items: List<PlotEntity>)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(item: PlotEntity)

    @Query("DELETE FROM plots WHERE id = :plotId")
    suspend fun deleteById(plotId: String)

    @Query("DELETE FROM plots WHERE farmId = :farmId AND syncStatus = 'SYNCED'")
    suspend fun clearSyncedForFarm(farmId: String)
}

@Dao
interface CropDao {
    @Query("SELECT * FROM crops WHERE plotId = :plotId ORDER BY updatedAtMillis DESC")
    fun observeCropsForPlot(plotId: String): Flow<List<CropEntity>>

    @Query("SELECT * FROM crops WHERE ownerId = :ownerId")
    suspend fun getCropsForOwner(ownerId: String): List<CropEntity>

    @Query("SELECT * FROM crops WHERE plotId = :plotId ORDER BY updatedAtMillis DESC")
    suspend fun getCropsForPlot(plotId: String): List<CropEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAll(items: List<CropEntity>)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(item: CropEntity)

    @Query("DELETE FROM crops WHERE id = :cropId")
    suspend fun deleteById(cropId: String)

    @Query("DELETE FROM crops WHERE plotId = :plotId AND syncStatus = 'SYNCED'")
    suspend fun clearSyncedForPlot(plotId: String)
}

@Dao
interface DiaryDao {
    @Query("SELECT * FROM local_diary ORDER BY activityDate DESC, updatedAtMillis DESC")
    suspend fun getAll(): List<DiaryEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(item: DiaryEntity)

    @Query("UPDATE local_diary SET serverId = :serverId, syncStatus = :status, lastSyncError = :error WHERE localId = :localId")
    suspend fun markSyncResult(localId: String, serverId: String?, status: String, error: String?)

    @Query("DELETE FROM local_diary WHERE localId = :localId OR serverId = :localId")
    suspend fun deleteById(localId: String)
}

@Dao
interface ExpenseDao {
    @Query("SELECT * FROM local_expenses ORDER BY expenseDate DESC, updatedAtMillis DESC")
    suspend fun getAll(): List<ExpenseEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(item: ExpenseEntity)

    @Query("UPDATE local_expenses SET serverId = :serverId, syncStatus = :status, lastSyncError = :error WHERE localId = :localId")
    suspend fun markSyncResult(localId: String, serverId: String?, status: String, error: String?)

    @Query("DELETE FROM local_expenses WHERE localId = :localId OR serverId = :localId")
    suspend fun deleteById(localId: String)
}

@Dao
interface FollowUpDao {
    @Query("SELECT * FROM local_follow_ups ORDER BY updatedAtMillis DESC")
    suspend fun getAll(): List<FollowUpEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(item: FollowUpEntity)

    @Query("UPDATE local_follow_ups SET serverId = :serverId, syncStatus = :status, lastSyncError = :error WHERE localId = :localId")
    suspend fun markSyncResult(localId: String, serverId: String?, status: String, error: String?)

    @Query("DELETE FROM local_follow_ups WHERE localId = :localId OR serverId = :localId")
    suspend fun deleteById(localId: String)
}

@Dao
interface SyncQueueDao {
    @Query("SELECT COUNT(*) FROM sync_queue WHERE status IN ('PENDING', 'FAILED', 'SYNCING')")
    fun observePendingCount(): Flow<Int>

    @Query("SELECT * FROM sync_queue WHERE localRecordId = :localRecordId LIMIT 1")
    suspend fun getById(localRecordId: String): SyncQueueEntity?

    @Query("SELECT * FROM sync_queue WHERE status IN ('PENDING', 'FAILED') ORDER BY createdAtMillis ASC")
    suspend fun getPendingItems(): List<SyncQueueEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun enqueue(item: SyncQueueEntity)

    @Query("UPDATE sync_queue SET status = :status, retryCount = :retryCount, lastError = :lastError WHERE localRecordId = :localRecordId")
    suspend fun updateStatus(localRecordId: String, status: String, retryCount: Int, lastError: String?)

    @Query("DELETE FROM sync_queue WHERE localRecordId = :localRecordId")
    suspend fun remove(localRecordId: String)
}

@Database(
    entities = [
        FarmEntity::class,
        PlotEntity::class,
        CropEntity::class,
        DiaryEntity::class,
        ExpenseEntity::class,
        FollowUpEntity::class,
        SyncQueueEntity::class,
    ],
    version = 2,
    exportSchema = true,
)
abstract class CropDoctorDatabase : RoomDatabase() {
    abstract fun farmDao(): FarmDao
    abstract fun plotDao(): PlotDao
    abstract fun cropDao(): CropDao
    abstract fun diaryDao(): DiaryDao
    abstract fun expenseDao(): ExpenseDao
    abstract fun followUpDao(): FollowUpDao
    abstract fun syncQueueDao(): SyncQueueDao

    companion object {
        /** Non-destructive migration preserving all existing farms, plots, crops, and sync_queue rows. */
        val MIGRATION_1_2 = object : Migration(1, 2) {
            override fun migrate(db: SupportSQLiteDatabase) {
                db.execSQL(
                    """
                    CREATE TABLE IF NOT EXISTS `local_diary` (
                        `localId` TEXT NOT NULL PRIMARY KEY,
                        `serverId` TEXT,
                        `clientRecordId` TEXT NOT NULL,
                        `farmId` TEXT NOT NULL,
                        `plotId` TEXT,
                        `cropId` TEXT,
                        `activityType` TEXT NOT NULL,
                        `notes` TEXT,
                        `activityDate` TEXT NOT NULL,
                        `syncStatus` TEXT NOT NULL,
                        `lastSyncError` TEXT,
                        `updatedAtMillis` INTEGER NOT NULL
                    )
                    """.trimIndent(),
                )
                db.execSQL(
                    """
                    CREATE TABLE IF NOT EXISTS `local_expenses` (
                        `localId` TEXT NOT NULL PRIMARY KEY,
                        `serverId` TEXT,
                        `clientRecordId` TEXT NOT NULL,
                        `farmId` TEXT NOT NULL,
                        `cropId` TEXT,
                        `category` TEXT NOT NULL,
                        `amount` REAL NOT NULL,
                        `currency` TEXT NOT NULL,
                        `expenseDate` TEXT NOT NULL,
                        `notes` TEXT,
                        `syncStatus` TEXT NOT NULL,
                        `lastSyncError` TEXT,
                        `updatedAtMillis` INTEGER NOT NULL
                    )
                    """.trimIndent(),
                )
                db.execSQL(
                    """
                    CREATE TABLE IF NOT EXISTS `local_follow_ups` (
                        `localId` TEXT NOT NULL PRIMARY KEY,
                        `serverId` TEXT,
                        `clientRecordId` TEXT NOT NULL,
                        `cropId` TEXT NOT NULL,
                        `scanId` TEXT,
                        `notes` TEXT,
                        `observedStatus` TEXT NOT NULL,
                        `reminderDate` TEXT,
                        `syncStatus` TEXT NOT NULL,
                        `lastSyncError` TEXT,
                        `updatedAtMillis` INTEGER NOT NULL
                    )
                    """.trimIndent(),
                )
            }
        }
    }
}
