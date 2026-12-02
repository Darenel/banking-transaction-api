package dev.darenel.banking;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
class MoneyTest{
 @Test void exactDecimals(){assertEquals(new BigDecimal("9.99"),Money.debit(new BigDecimal("10.00"),new BigDecimal("0.01")));assertThrows(IllegalArgumentException.class,()->Money.positive(new BigDecimal("0.001")));assertThrows(IllegalArgumentException.class,()->Money.debit(new BigDecimal("1.00"),new BigDecimal("2")));}
}
