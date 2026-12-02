package dev.darenel.banking;
import java.math.*;
public final class Money {
 private Money(){}
 public static BigDecimal positive(BigDecimal amount){
  if(amount==null || amount.signum()<=0 || amount.compareTo(new BigDecimal("99999999999999.99"))>0) throw new IllegalArgumentException("Invalid amount");
  try{return amount.setScale(2,RoundingMode.UNNECESSARY);}catch(ArithmeticException e){throw new IllegalArgumentException("Only two decimals");}
 }
 public static BigDecimal debit(BigDecimal balance,BigDecimal amount){
  amount=positive(amount); if(balance.compareTo(amount)<0)throw new IllegalArgumentException("Insufficient funds");
  return balance.subtract(amount);
 }
}
