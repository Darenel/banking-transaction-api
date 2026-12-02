package dev.darenel.banking;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.dao.DataIntegrityViolationException;
import java.util.Map;
@RestControllerAdvice
class Errors {
 @ExceptionHandler(Problem.class) ResponseEntity<?> problem(Problem e) { return ResponseEntity.status(e.status).body(Map.of("code",e.code,"message",e.getMessage())); }
 @ExceptionHandler({MethodArgumentNotValidException.class,HttpMessageNotReadableException.class,IllegalArgumentException.class,org.springframework.web.bind.ServletRequestBindingException.class,org.springframework.web.method.annotation.MethodArgumentTypeMismatchException.class}) ResponseEntity<?> bad(Exception e) {return ResponseEntity.badRequest().body(Map.of("code","INVALID_REQUEST","message","Check request fields"));}
 @ExceptionHandler(DataIntegrityViolationException.class) ResponseEntity<?> conflict(Exception e) { return ResponseEntity.status(409).body(Map.of("code","CONFLICT","message","Conflicting record")); }
}
class Problem extends RuntimeException {
 final int status; final String code;
 Problem(int status,String code,String message) {super(message);this.status=status;this.code=code;}
}
