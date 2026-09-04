package com.gymgirl.backend.exception;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.http.HttpStatus;

@Getter
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public enum ErrorCode {

    // Common request and validation errors
    INVALID_REQUEST("Yêu cầu không hợp lệ", HttpStatus.BAD_REQUEST),
    VALIDATION_ERROR("Dữ liệu không hợp lệ", HttpStatus.BAD_REQUEST),

    // Authentication and authorization errors
    UNAUTHORIZED("Bạn chưa đăng nhập", HttpStatus.UNAUTHORIZED),
    ACCESS_DENIED("Bạn không có quyền thực hiện", HttpStatus.FORBIDDEN),

    // Account and phone errors
    ACCOUNT_NOT_REGISTERED("Số điện thoại chưa được đăng ký", HttpStatus.NOT_FOUND),
    ACCOUNT_INACTIVE("Tài khoản không hoạt động", HttpStatus.FORBIDDEN),
    INVALID_CREDENTIALS("Số điện thoại hoặc mật khẩu không đúng", HttpStatus.UNAUTHORIZED),
    PASSWORD_REQUIRED("Tài khoản này đã có mật khẩu, vui lòng nhập mật khẩu", HttpStatus.UNAUTHORIZED),
    PASSWORD_REUSE_NOT_ALLOWED("Mật khẩu mới phải khác mật khẩu hiện tại", HttpStatus.BAD_REQUEST),
    INVALID_PHONE("Số điện thoại không hợp lệ", HttpStatus.BAD_REQUEST),
    PHONE_ALREADY_REGISTERED("Số điện thoại đã được đăng ký", HttpStatus.CONFLICT),

    // Admin and branch errors
    ADMIN_PERMISSION_ESCALATION_DENIED("Không thể cấp quyền cao hơn quyền hiện có", HttpStatus.FORBIDDEN),
    ADMIN_BRANCH_ASSIGNMENT_DENIED("Không thể cấp quyền tại chi nhánh ngoài phạm vi quản lý", HttpStatus.FORBIDDEN),
    BRANCH_NOT_FOUND("Không tìm thấy chi nhánh", HttpStatus.NOT_FOUND),
    BRANCH_CODE_ALREADY_EXISTS("Mã chi nhánh đã tồn tại", HttpStatus.CONFLICT),

    // Customer errors
    CUSTOMER_NOT_FOUND("Không tìm thấy khách hàng", HttpStatus.NOT_FOUND),
    CUSTOMER_FULL_NAME_REQUIRED("Tên khách hàng không được để trống", HttpStatus.BAD_REQUEST),
    CUSTOMER_UPDATE_EMPTY("Không có thông tin khách hàng cần cập nhật", HttpStatus.BAD_REQUEST),
    CUSTOMER_INACTIVE("Khách hàng không hoạt động", HttpStatus.CONFLICT),

    // Package and membership errors
    PACKAGE_PLAN_NOT_FOUND("Không tìm thấy gói tập", HttpStatus.NOT_FOUND),
    PACKAGE_PLAN_CODE_ALREADY_EXISTS("Mã gói tập đã tồn tại", HttpStatus.CONFLICT),
    CUSTOMER_PACKAGE_NOT_FOUND("Không tìm thấy gói của khách hàng", HttpStatus.NOT_FOUND),
    CUSTOMER_ACTIVE_PACKAGE_NOT_FOUND("Khách hàng không có gói đang hoạt động", HttpStatus.CONFLICT),
    CUSTOMER_PACKAGE_ALREADY_ACTIVE("Khách hàng đã có gói hiện hành", HttpStatus.CONFLICT),
    CUSTOMER_PACKAGE_SESSIONS_EXHAUSTED("Gói đã hết buổi tập", HttpStatus.CONFLICT),
    CUSTOMER_PACKAGE_INACTIVE("Gói của booking không còn hoạt động", HttpStatus.CONFLICT),
    CUSTOMER_PACKAGE_STATUS_CHANGE_NOT_ALLOWED("Không thể đổi trạng thái gói ở bước hiện tại", HttpStatus.CONFLICT),
    CUSTOMER_PACKAGE_HAS_ACTIVE_BOOKINGS("Cần xử lý các booking còn mở trước khi bảo lưu gói", HttpStatus.CONFLICT),
    CUSTOMER_PACKAGE_TRANSFER_NOT_ALLOWED("Gói này không thể pass cho người khác", HttpStatus.CONFLICT),
    CUSTOMER_PACKAGE_TRANSFER_SELF_NOT_ALLOWED("Không thể pass gói cho chính khách đang sở hữu", HttpStatus.BAD_REQUEST),
    CUSTOMER_PACKAGE_TRANSFER_TARGET_HAS_PACKAGE("Người nhận đang có gói hiện hành", HttpStatus.CONFLICT),
    CUSTOMER_PACKAGE_TRANSFER_PLAN_MISMATCH("Người nhận đang có gói khác loại; chỉ cộng dồn được gói cùng loại", HttpStatus.CONFLICT),
    PACKAGE_PAYMENT_AMOUNT_MISMATCH("Số tiền thanh toán phải bằng giá gói", HttpStatus.BAD_REQUEST),
    PACKAGE_PURCHASE_IDEMPOTENCY_CONFLICT("Idempotency-Key đã được dùng cho yêu cầu mua gói khác", HttpStatus.CONFLICT),
    PACKAGE_GOAL_REQUIRED("Cần nhập ít nhất một mục tiêu", HttpStatus.BAD_REQUEST),

    // Coach errors
    COACH_NOT_FOUND("Không tìm thấy PT", HttpStatus.NOT_FOUND),
    COACH_UPDATE_EMPTY("Không có thông tin PT cần cập nhật", HttpStatus.BAD_REQUEST),
    COACH_NAME_REQUIRED("Tên PT không được để trống", HttpStatus.BAD_REQUEST),
    COACH_AVAILABILITY_NOT_FOUND("Không tìm thấy lịch rảnh của PT", HttpStatus.NOT_FOUND),
    COACH_AVAILABILITY_OVERLAP("Khoảng thời gian rảnh bị trùng", HttpStatus.CONFLICT),
    COACH_AVAILABILITY_OUTSIDE_WEEK("Lịch rảnh phải nằm trong cùng một tuần", HttpStatus.BAD_REQUEST),
    COACH_LEAVE_OVERLAP("Khoảng nghỉ bị trùng", HttpStatus.CONFLICT),
    INVALID_TIME_RANGE("Thời gian bắt đầu phải trước thời gian kết thúc", HttpStatus.BAD_REQUEST),
    COACH_AVAILABILITY_WINDOW_CLOSED("Đã hết thời gian PT đăng ký lịch rảnh", HttpStatus.CONFLICT),
    COACH_AVAILABILITY_OVERRIDE_REASON_REQUIRED("Admin phải nhập lý do khi chỉnh lịch ngoài thời hạn", HttpStatus.BAD_REQUEST),
    COACH_AVAILABILITY_HAS_ASSIGNED_CLASSES("Ca đã được dùng để phân lớp; Admin cần đổi PT trước khi hủy", HttpStatus.CONFLICT),
    COACH_CHANGE_REQUEST_ALREADY_PENDING("PT đã có yêu cầu cùng loại đang chờ xử lý", HttpStatus.CONFLICT),
    COACH_CHANGE_REQUEST_NOT_FOUND("Không tìm thấy yêu cầu thay đổi của PT", HttpStatus.NOT_FOUND),
    COACH_CHANGE_REQUEST_INVALID("Nội dung yêu cầu thay đổi của PT không hợp lệ", HttpStatus.BAD_REQUEST),
    COACH_CHANGE_REQUEST_INVALID_STATE("Yêu cầu thay đổi của PT đã được xử lý", HttpStatus.CONFLICT),
    COACH_LEAVE_HAS_ASSIGNED_CLASSES("PT đang có lớp trong thời gian xin nghỉ; cần phân PT thay thế trước", HttpStatus.CONFLICT),

    // Booking and attendance errors
    BOOKING_NOT_FOUND("Không tìm thấy booking", HttpStatus.NOT_FOUND),
    BOOKING_ALREADY_EXISTS_FOR_DAY("Khách đã có lịch tập trong ngày", HttpStatus.CONFLICT),
    BOOKING_WEEK_NOT_OPEN("Tuần này chưa mở hoặc đã khóa đăng ký", HttpStatus.CONFLICT),
    BOOKING_CANCELLATION_NOT_ALLOWED("Trạng thái booking không cho phép hủy", HttpStatus.CONFLICT),
    BOOKING_CANCELLATION_LOCKED("Ca tập đã khóa hủy", HttpStatus.CONFLICT),
    BOOKING_IDEMPOTENCY_CONFLICT("Idempotency-Key đã được dùng cho giờ khác", HttpStatus.CONFLICT),
    BOOKING_CREATE_IDEMPOTENCY_CONFLICT("Idempotency-Key đã được dùng cho yêu cầu đặt lịch khác", HttpStatus.CONFLICT),
    BOOKING_RESCHEDULE_NOT_ALLOWED("Trạng thái booking không cho phép đổi lịch", HttpStatus.CONFLICT),
    BOOKING_RESCHEDULE_LOCKED("Lịch cũ đã khóa thay đổi", HttpStatus.CONFLICT),
    BOOKING_RESCHEDULE_SAME_SLOT("Giờ mới phải khác giờ hiện tại", HttpStatus.BAD_REQUEST),
    BOOKING_TARGET_WEEK_NOT_OPEN("Tuần của lịch mới chưa mở đăng ký", HttpStatus.CONFLICT),
    BOOKING_SLOT_LOCKED("Ca tập đã khóa đăng ký", HttpStatus.CONFLICT),
    BOOKING_SLOT_INVALID_TIME("Ca tập phải bắt đầu đúng giờ trong giờ hoạt động", HttpStatus.BAD_REQUEST),
    BOOKING_SLOT_FULL("Ca tập đã đủ chỗ", HttpStatus.CONFLICT),
    ATTENDANCE_STATUS_INVALID("Điểm danh chỉ nhận CHECKED_IN hoặc NO_SHOW", HttpStatus.BAD_REQUEST),
    CLASS_SESSION_NOT_ATTENDABLE("Lớp không ở trạng thái cho phép điểm danh", HttpStatus.CONFLICT),
    BOOKING_ATTENDANCE_NOT_ALLOWED("Booking đã được xử lý hoặc không thể điểm danh", HttpStatus.CONFLICT),
    BOOKING_PROGRESS_ALREADY_RECORDED("Booking đã được ghi nhận trong tiến độ", HttpStatus.CONFLICT),

    // Schedule and class errors
    SCHEDULE_WEEK_NOT_FOUND("Không tìm thấy tuần lịch", HttpStatus.NOT_FOUND),
    SCHEDULE_WEEK_TAB_INVALID("week chỉ nhận current hoặc next", HttpStatus.BAD_REQUEST),
    SCHEDULE_WEEK_NOT_READY("Tuần chưa ở bước xếp lịch", HttpStatus.CONFLICT),
    CLASS_SESSION_NOT_FOUND("Không tìm thấy lớp tập", HttpStatus.NOT_FOUND),
    CLASS_SESSION_DEMAND_NOT_FOUND("Không có booking phù hợp để mở lớp", HttpStatus.CONFLICT),
    CLASS_SESSION_COUNT_MISMATCH("Số lớp không khớp nhu cầu và sức chứa", HttpStatus.CONFLICT),
    CLASS_SESSION_ALREADY_OPENED("Các lớp cho khung giờ và gói này đã được mở", HttpStatus.CONFLICT),
    CLASS_SESSION_OUTSIDE_WEEK("Ca tập phải nằm trong tuần được xếp lịch", HttpStatus.BAD_REQUEST),
    COACH_SLOT_UNAVAILABLE("PT không rảnh trong ca này", HttpStatus.CONFLICT),
    COACH_SCHEDULE_CONFLICT("PT đã được xếp vào lớp trùng giờ", HttpStatus.CONFLICT),
    SCHEDULE_PUBLISH_WINDOW_CLOSED("Ngoài khung giờ công bố lịch đã cấu hình", HttpStatus.CONFLICT),
    CLASS_SESSION_NOT_CREATED("Chưa mở lớp", HttpStatus.CONFLICT),
    CLASS_SESSION_COACH_REQUIRED("Mọi lớp phải có PT trước khi publish", HttpStatus.CONFLICT),
    CLASS_SESSION_COACH_UNAVAILABLE("Lịch PT bị trùng hoặc PT không còn khả dụng", HttpStatus.CONFLICT),
    CLASS_SESSION_CAPACITY_INSUFFICIENT("Không đủ chỗ để xếp toàn bộ booking", HttpStatus.CONFLICT),
    CLASS_SESSION_ALREADY_CLOSED("Lớp đã được đóng bằng yêu cầu khác", HttpStatus.CONFLICT),
    CLASS_SESSION_CLOSE_NOT_ALLOWED("Lớp không ở trạng thái cho phép đóng", HttpStatus.CONFLICT),
    CLASS_SESSION_HAS_UNPROCESSED_BOOKINGS("Phải xử lý toàn bộ booking trước khi đóng lớp", HttpStatus.CONFLICT),
    CLASS_SESSION_REOPEN_NOT_ALLOWED("Chỉ lớp đã đóng mới được mở lại", HttpStatus.CONFLICT),
    CLASS_CLOSURE_RECORD_NOT_FOUND("Không tìm thấy dữ liệu lần đóng lớp", HttpStatus.NOT_FOUND),
    CLASS_SESSION_ASSESSMENT_ALREADY_CREATED("Không thể mở lại lớp sau khi đã tạo đánh giá cuối", HttpStatus.CONFLICT),
    SUPPLEMENTAL_CLASS_WEEK_NOT_OPEN("Chỉ được mở lớp bổ sung cho tuần đã công bố hoặc đang diễn ra", HttpStatus.CONFLICT),
    SUPPLEMENTAL_CLASS_SLOT_STARTED("Chỉ được mở lớp bổ sung trước giờ bắt đầu ca", HttpStatus.CONFLICT),
    SUPPLEMENTAL_CLASS_PLAN_INVALID("Gói tập của lớp bổ sung không hợp lệ", HttpStatus.BAD_REQUEST),
    SUPPLEMENTAL_CLASS_IDEMPOTENCY_CONFLICT("Idempotency-Key đã được dùng cho yêu cầu mở lớp bổ sung khác", HttpStatus.CONFLICT),
    COACH_DAILY_CLASS_LIMIT_REACHED("PT đã đạt số lớp tối đa trong ngày", HttpStatus.CONFLICT),

    // Final assessment errors
    FINAL_ASSESSMENT_NOT_FOUND("Không tìm thấy đánh giá cuối", HttpStatus.NOT_FOUND),
    FINAL_ASSESSMENT_REJECTION_REASON_REQUIRED("Từ chối đánh giá phải có lý do", HttpStatus.BAD_REQUEST),
    CUSTOMER_PACKAGE_NOT_READY_FOR_ASSESSMENT("Gói chưa sẵn sàng để đánh giá cuối", HttpStatus.CONFLICT),
    FINAL_ASSESSMENT_ACCESS_DENIED("Bạn không được thao tác đánh giá cuối này", HttpStatus.FORBIDDEN),
    FINAL_ASSESSMENT_INVALID_STATE("Trạng thái đánh giá cuối không hợp lệ", HttpStatus.CONFLICT),

    // Report errors
    REPORT_DATE_RANGE_INVALID("Khoảng báo cáo phải từ 1 ngày đến tối đa 1 năm", HttpStatus.BAD_REQUEST),

    // OTP errors
    OTP_RESEND_TOO_SOON("Vui lòng chờ trước khi yêu cầu OTP mới", HttpStatus.TOO_MANY_REQUESTS),
    OTP_RATE_LIMITED("Đã vượt quá số lần gửi OTP cho phép", HttpStatus.TOO_MANY_REQUESTS),
    OTP_INVALID_OR_EXPIRED("OTP không đúng hoặc đã hết hạn", HttpStatus.BAD_REQUEST),

    // Token and session errors
    REFRESH_TOKEN_INVALID("Refresh token không hợp lệ", HttpStatus.UNAUTHORIZED),
    SESSION_REVOKED("Phiên đăng nhập đã hết hiệu lực", HttpStatus.UNAUTHORIZED),

    // Resource and system errors
    NOTIFICATION_NOT_FOUND("Không tìm thấy thông báo", HttpStatus.NOT_FOUND),
    MESSAGE_NOT_FOUND("Không tìm thấy tin nhắn", HttpStatus.NOT_FOUND),
    MESSAGE_CONTENT_REQUIRED("Nội dung tin nhắn không được để trống", HttpStatus.BAD_REQUEST),
    MESSAGE_ACCESS_DENIED("Bạn không có quyền thao tác tin nhắn này", HttpStatus.FORBIDDEN),
    MESSAGE_ALREADY_READ("Tin nhắn đã được đánh dấu đã đọc", HttpStatus.CONFLICT),
    MESSAGE_READ_NOT_ALLOWED("Không thể đánh dấu tin nhắn này là đã đọc", HttpStatus.CONFLICT),
    MESSAGE_REACTION_REQUIRED("Reaction không được để trống", HttpStatus.BAD_REQUEST),
    MESSAGE_REACTION_NOT_FOUND("Không tìm thấy reaction", HttpStatus.NOT_FOUND),
    MESSAGE_ATTACHMENT_URL_REQUIRED("URL attachment không được để trống", HttpStatus.BAD_REQUEST),
    MESSAGE_ATTACHMENT_NOT_FOUND("Không tìm thấy attachment", HttpStatus.NOT_FOUND),
    ROOM_NOT_FOUND("Không tìm thấy phòng chat", HttpStatus.NOT_FOUND),
    ROOM_MEMBER_NOT_FOUND("Không tìm thấy thành viên phòng chat", HttpStatus.NOT_FOUND),
    ROOM_MEMBER_REQUIRED("Người dùng phải là thành viên phòng chat", HttpStatus.FORBIDDEN),
    ROOM_DIRECT_SELF_NOT_ALLOWED("Không thể tạo phòng trực tiếp với chính mình", HttpStatus.BAD_REQUEST),
    ROOM_DIRECT_OPERATION_NOT_ALLOWED("Thao tác này không áp dụng cho phòng trực tiếp", HttpStatus.CONFLICT),
    ROOM_GROUP_NAME_REQUIRED("Tên nhóm không được để trống", HttpStatus.BAD_REQUEST),
    ROOM_OWNER_REQUIRED("Chỉ chủ phòng mới được thực hiện thao tác này", HttpStatus.FORBIDDEN),
    ROOM_ADMIN_OR_OWNER_REQUIRED("Chỉ chủ phòng hoặc quản trị viên mới được thực hiện thao tác này", HttpStatus.FORBIDDEN),
    ROOM_ROLE_REQUIRED("Vai trò không được để trống", HttpStatus.BAD_REQUEST),
    ROOM_ROLE_CHANGE_NOT_ALLOWED("Không thể đổi vai trò này trực tiếp", HttpStatus.CONFLICT),
    ROOM_OWNER_TRANSFER_INVALID("Chủ phòng mới không hợp lệ", HttpStatus.BAD_REQUEST),
    ROOM_MEMBER_ALREADY_EXISTS("Người dùng đã là thành viên phòng chat", HttpStatus.CONFLICT),
    ROOM_INVITE_NOT_FOUND("Không tìm thấy lời mời phòng chat", HttpStatus.NOT_FOUND),
    ROOM_INVITE_INVALID_STATE("Lời mời phòng chat không ở trạng thái hợp lệ", HttpStatus.CONFLICT),
    ROOM_INVITE_ACCESS_DENIED("Bạn không có quyền thao tác lời mời này", HttpStatus.FORBIDDEN),
    ROOM_INVITE_ALREADY_EXISTS("Lời mời đang chờ đã tồn tại", HttpStatus.CONFLICT),
    RESOURCE_NOT_FOUND("Không tìm thấy dữ liệu", HttpStatus.NOT_FOUND),
    INTERNAL_SERVER_ERROR("Hệ thống đang gặp sự cố", HttpStatus.INTERNAL_SERVER_ERROR);

    String message;
    HttpStatus status;

    public String getCode() {
        return name();
    }
}
