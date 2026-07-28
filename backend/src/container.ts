import Database from 'better-sqlite3';

import { AuditRepository } from './core/audit/audit.repository';
import { AuditService } from './core/audit/audit.service';
import { AuthRepository } from './core/authentication/auth.repository';
import { JwtService } from './core/authentication/jwt.service';
import { AuthService } from './core/authentication/auth.service';
import { AuthController } from './core/authentication/auth.controller';
import { AuthorizationEngine } from './core/authorization/authorization.engine';
import { PermissionRepository } from './core/authorization/permission.repository';
import { PermissionService } from './core/authorization/permission.service';
import { StorageService } from './core/storage/storage.service';
import { BackupService } from './core/backup/backup.service';
import { HealthService } from './core/health/health.service';
import { NotificationService } from './core/notification/notification.service';
import { SchedulerService } from './core/scheduler/scheduler.service';

import { TenantRepository } from './modules/tenants/tenant.repository';
import { TenantService } from './modules/tenants/tenant.service';
import { TenantController } from './modules/tenants/tenant.controller';

import { UserRepository } from './modules/users/user.repository';
import { UserService } from './modules/users/user.service';
import { UserController } from './modules/users/user.controller';

import { RoleRepository } from './modules/roles/role.repository';
import { RoleService } from './modules/roles/role.service';
import { RoleController } from './modules/roles/role.controller';

import { CourseRepository } from './modules/courses/course.repository';
import { CourseService } from './modules/courses/course.service';
import { CourseController } from './modules/courses/course.controller';

import { ClassRepository } from './modules/classes/class.repository';
import { ClassService } from './modules/classes/class.service';
import { ClassController } from './modules/classes/class.controller';

import { StudentRepository } from './modules/students/student.repository';
import { StudentService } from './modules/students/student.service';
import { StudentController } from './modules/students/student.controller';

import { StaffRepository } from './modules/staff/staff.repository';
import { StaffService } from './modules/staff/staff.service';
import { StaffController } from './modules/staff/staff.controller';

import { LessonRepository } from './modules/lessons/lesson.repository';
import { LessonService } from './modules/lessons/lesson.service';
import { LessonController } from './modules/lessons/lesson.controller';

import { AttendanceRepository } from './modules/attendance/attendance.repository';
import { AttendanceService } from './modules/attendance/attendance.service';
import { AttendanceController } from './modules/attendance/attendance.controller';

export class Container {
  readonly auditRepository: AuditRepository;
  readonly auditService: AuditService;
  readonly authRepository: AuthRepository;
  readonly jwtService: JwtService;
  readonly authService: AuthService;
  readonly authController: AuthController;
  readonly authorizationEngine: AuthorizationEngine;
  readonly permissionRepository: PermissionRepository;
  readonly permissionService: PermissionService;
  readonly storageService: StorageService;
  readonly backupService: BackupService;
  readonly healthService: HealthService;
  readonly notificationService: NotificationService;
  readonly schedulerService: SchedulerService;

  readonly tenantRepository: TenantRepository;
  readonly tenantService: TenantService;
  readonly tenantController: TenantController;

  readonly userRepository: UserRepository;
  readonly userService: UserService;
  readonly userController: UserController;

  readonly roleRepository: RoleRepository;
  readonly roleService: RoleService;
  readonly roleController: RoleController;

  readonly courseRepository: CourseRepository;
  readonly courseService: CourseService;
  readonly courseController: CourseController;

  readonly classRepository: ClassRepository;
  readonly classService: ClassService;
  readonly classController: ClassController;

  readonly studentRepository: StudentRepository;
  readonly studentService: StudentService;
  readonly studentController: StudentController;

  readonly staffRepository: StaffRepository;
  readonly staffService: StaffService;
  readonly staffController: StaffController;

  readonly lessonRepository: LessonRepository;
  readonly lessonService: LessonService;
  readonly lessonController: LessonController;

  readonly attendanceRepository: AttendanceRepository;
  readonly attendanceService: AttendanceService;
  readonly attendanceController: AttendanceController;

  constructor(db: Database.Database) {
    this.auditRepository = new AuditRepository(db);
    this.auditService = new AuditService(this.auditRepository);

    this.authRepository = new AuthRepository(db);
    this.jwtService = new JwtService();
    this.authService = new AuthService(this.authRepository, this.jwtService, this.auditService);
    this.authController = new AuthController(this.authService);

    this.authorizationEngine = new AuthorizationEngine(db);
    this.permissionRepository = new PermissionRepository(db);
    this.permissionService = new PermissionService(this.permissionRepository, this.authorizationEngine, this.auditService);

    this.storageService = new StorageService();
    this.backupService = new BackupService(db, this.auditService);
    this.healthService = new HealthService(db);
    this.notificationService = new NotificationService(db);
    this.schedulerService = new SchedulerService(this.backupService, this.storageService);

    this.tenantRepository = new TenantRepository(db);
    this.tenantService = new TenantService(this.tenantRepository, this.auditService);
    this.tenantController = new TenantController(this.tenantService);

    this.userRepository = new UserRepository(db);
    this.userService = new UserService(this.userRepository, this.auditService);
    this.userController = new UserController(this.userService);

    this.roleRepository = new RoleRepository(db);
    this.roleService = new RoleService(this.roleRepository, this.permissionService, this.auditService);
    this.roleController = new RoleController(this.roleService);

    this.courseRepository = new CourseRepository(db);
    this.courseService = new CourseService(this.courseRepository, this.auditService);
    this.courseController = new CourseController(this.courseService);

    this.classRepository = new ClassRepository(db);
    this.classService = new ClassService(this.classRepository, this.auditService);
    this.classController = new ClassController(this.classService);

    this.studentRepository = new StudentRepository(db);
    this.studentService = new StudentService(this.studentRepository, this.auditService);
    this.studentController = new StudentController(this.studentService);

    this.staffRepository = new StaffRepository(db);
    this.staffService = new StaffService(this.staffRepository, this.auditService);
    this.staffController = new StaffController(this.staffService);

    this.lessonRepository = new LessonRepository(db);
    this.lessonService = new LessonService(this.lessonRepository, this.auditService);
    this.lessonController = new LessonController(this.lessonService);

    this.attendanceRepository = new AttendanceRepository(db);
    this.attendanceService = new AttendanceService(this.attendanceRepository, this.lessonRepository, this.auditService);
    this.attendanceController = new AttendanceController(this.attendanceService);
  }
}
