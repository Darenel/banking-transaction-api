package dev.darenel.banking;
import java.math.BigDecimal;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
@Service
public class TransferService {
 private final BankingPort port;
 public TransferService(BankingPort port){this.port=port;}
 @Transactional
 public BankingPort.Transfer transfer(String key,UUID from,UUID to,BigDecimal raw){
  BigDecimal amount=Money.positive(raw);
  if(key==null || key.isBlank() || key.length()>128 || from==null || to==null || from.equals(to))
   throw new Problem(400,"INVALID_TRANSFER","Distinct accounts and an idempotency key are required");
  if(!port.claim(key,from,to,amount)) return port.replay(key,from,to,amount);
  var accounts=port.lockAccounts(from,to);
  if(accounts.size()!=2)throw new Problem(404,"ACCOUNT_NOT_FOUND","Account not found");
  var source=accounts.stream().filter(a->a.id().equals(from)).findFirst().orElseThrow();
  var target=accounts.stream().filter(a->a.id().equals(to)).findFirst().orElseThrow();
  if(!source.currency().equals(target.currency()))throw new Problem(409,"CURRENCY_MISMATCH","Currencies differ");
  if(source.balance().compareTo(amount)<0)throw new Problem(409,"INSUFFICIENT_FUNDS","Insufficient balance");
  port.updateBalance(from,Money.debit(source.balance(),amount));
  port.updateBalance(to,target.balance().add(amount));
  return port.book(key,from,to,amount,source.currency());
 }
}
