package dev.darenel.banking;
import java.math.BigDecimal;
import java.util.*;
public interface BankingPort {
 record Account(UUID id,String owner,String currency,BigDecimal balance){}
 record Transfer(UUID id,UUID fromAccountId,UUID toAccountId,BigDecimal amount,String currency,String createdAt){}
 record Entry(UUID id,UUID transferId,UUID accountId,String direction,BigDecimal amount,String createdAt){}
 boolean claim(String key,UUID from,UUID to,BigDecimal amount);
 Transfer replay(String key,UUID from,UUID to,BigDecimal amount);
 List<Account> lockAccounts(UUID from,UUID to);
 void updateBalance(UUID id,BigDecimal balance);
 Transfer book(String key,UUID from,UUID to,BigDecimal amount,String currency);
}
