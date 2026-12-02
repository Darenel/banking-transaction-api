package dev.darenel.banking;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.util.*;
import org.springframework.web.bind.annotation.*;
@RestController @RequestMapping("/api/v1")
class BankingController {
 private final TransferService service;private final PostgresBanking db;
 BankingController(TransferService service,PostgresBanking db){this.service=service;this.db=db;}
 record TransferRequest(@NotNull UUID fromAccountId,@NotNull UUID toAccountId,@NotNull @DecimalMin("0.01") @Digits(integer=14,fraction=2) BigDecimal amount){}
 @GetMapping("/accounts") List<BankingPort.Account> accounts(@RequestParam(defaultValue="50") int limit,@RequestParam(defaultValue="0") int offset){return db.accounts(Math.clamp(limit,1,100),Math.max(0,offset));}
 @GetMapping("/transfers") List<BankingPort.Transfer> transfers(@RequestParam(defaultValue="50") int limit,@RequestParam(defaultValue="0") int offset){return db.transfers(Math.clamp(limit,1,100),Math.max(0,offset));}
 @GetMapping("/accounts/{id}/ledger") List<BankingPort.Entry> ledger(@PathVariable UUID id,@RequestParam(defaultValue="50") int limit,@RequestParam(defaultValue="0") int offset){return db.entries(id,Math.clamp(limit,1,100),Math.max(0,offset));}
 @PostMapping("/transfers") BankingPort.Transfer transfer(@RequestHeader("Idempotency-Key") String key,@Valid @RequestBody TransferRequest req){return service.transfer(key,req.fromAccountId(),req.toAccountId(),req.amount());}
}
